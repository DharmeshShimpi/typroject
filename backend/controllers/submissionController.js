import { supabase } from '../supabaseClient.js';

const validUrl = (value) => {
    if (!value) return true;
    try {
        const url = new URL(value);
        return ['http:', 'https:'].includes(url.protocol);
    } catch {
        return false;
    }
};

async function getAccessibleGroup(groupId, userId) {
    const { data: group, error: groupError } = await supabase
        .from('student_groups')
        .select('id, organization_id, created_by')
        .eq('id', groupId)
        .maybeSingle();

    if (groupError) throw groupError;
    if (!group) return { error: 'Project group not found', status: 404 };

    const { data: membership, error: membershipError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', groupId)
        .eq('student_id', userId)
        .maybeSingle();

    if (membershipError) throw membershipError;
    if (!membership) return { error: 'Only project members can submit this project', status: 403 };

    return { group };
}

export const getProjectSubmission = async (req, res) => {
    try {
        const { groupId } = req.params;
        const access = await getAccessibleGroup(groupId, req.user.id);
        if (access.error) {
            return res.status(access.status).json({ success: false, message: access.error });
        }

        const { data: submission, error } = await supabase
            .from('project_submissions')
            .select('*')
            .eq('group_id', groupId)
            .maybeSingle();

        if (error) throw error;
        return res.json({ success: true, submission: submission || null });
    } catch (error) {
        console.error('get project submission error:', error);
        return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
    }
};

export const submitProject = async (req, res) => {
    try {
        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({ success: false, message: 'Only students can submit projects' });
        }

        const { groupId } = req.params;
        const { repositoryUrl, demoUrl, documentUrl, notes } = req.body;

        if (!repositoryUrl && !demoUrl && !documentUrl) {
            return res.status(400).json({
                success: false,
                message: 'Provide at least a repository, demo, or document URL'
            });
        }

        for (const [label, value] of [
            ['Repository', repositoryUrl],
            ['Demo', demoUrl],
            ['Document', documentUrl]
        ]) {
            if (!validUrl(value)) {
                return res.status(400).json({
                    success: false,
                    message: `${label} URL must use HTTP or HTTPS`
                });
            }
        }

        const access = await getAccessibleGroup(groupId, req.user.id);
        if (access.error) {
            return res.status(access.status).json({ success: false, message: access.error });
        }

        const { data: existingSubmission, error: existingError } = await supabase
            .from('project_submissions')
            .select('status')
            .eq('group_id', groupId)
            .maybeSingle();
        if (existingError) throw existingError;
        if (existingSubmission?.status === 'approved') {
            return res.status(409).json({
                success: false,
                message: 'An approved submission cannot be changed'
            });
        }

        const submissionData = {
            group_id: groupId,
            organization_id: access.group.organization_id,
            submitted_by: req.user.id,
            repository_url: repositoryUrl?.trim() || null,
            demo_url: demoUrl?.trim() || null,
            document_url: documentUrl?.trim() || null,
            notes: typeof notes === 'string' ? notes.trim().slice(0, 2000) : null,
            status: 'pending',
            feedback: null,
            submitted_at: new Date().toISOString(),
            reviewed_by: null,
            reviewed_at: null,
            updated_at: new Date().toISOString()
        };

        const { data: submission, error } = await supabase
            .from('project_submissions')
            .upsert(submissionData, { onConflict: 'group_id' })
            .select('*')
            .single();

        if (error) throw error;
        return res.status(200).json({
            success: true,
            message: 'Project submitted successfully',
            submission
        });
    } catch (error) {
        console.error('submit project error:', error);
        return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
    }
};

export const withdrawProjectSubmission = async (req, res) => {
    try {
        const { submissionId } = req.params;
        const { data: submission, error: submissionError } = await supabase
            .from('project_submissions')
            .select('id, submitted_by, status, group_id')
            .eq('id', submissionId)
            .maybeSingle();

        if (submissionError) throw submissionError;
        if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
        if (submission.status === 'approved') {
            return res.status(409).json({ success: false, message: 'An approved submission cannot be withdrawn' });
        }

        const { data: group, error: groupError } = await supabase
            .from('student_groups')
            .select('created_by')
            .eq('id', submission.group_id)
            .maybeSingle();
        if (groupError) throw groupError;

        const { data: membership, error: membershipError } = await supabase
            .from('group_members')
            .select('id')
            .eq('group_id', submission.group_id)
            .eq('student_id', req.user.id)
            .maybeSingle();
        if (membershipError) throw membershipError;

        if (!membership || (submission.submitted_by !== req.user.id && group?.created_by !== req.user.id)) {
            return res.status(403).json({ success: false, message: 'Only project members can withdraw this submission' });
        }

        const { error } = await supabase
            .from('project_submissions')
            .delete()
            .eq('id', submissionId);

        if (error) throw error;
        return res.json({ success: true, message: 'Submission withdrawn' });
    } catch (error) {
        console.error('withdraw submission error:', error);
        return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
    }
};

export const reviewProjectSubmission = async (req, res) => {
    try {
        if (req.user.user_metadata?.role !== 'teacher') {
            return res.status(403).json({ success: false, message: 'Only teachers can review submissions' });
        }

        const { submissionId } = req.params;
        const { status, feedback } = req.body;
        const validStatuses = ['approved', 'revision_requested', 'rejected'];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: 'Invalid review status' });
        }

        const { data: submission, error: submissionError } = await supabase
            .from('project_submissions')
            .select('id, organization_id')
            .eq('id', submissionId)
            .maybeSingle();

        if (submissionError) throw submissionError;
        if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });

        const { data: organization, error: organizationError } = await supabase
            .from('organizations')
            .select('id')
            .eq('id', submission.organization_id)
            .eq('teacher_id', req.user.id)
            .maybeSingle();

        if (organizationError) throw organizationError;
        if (!organization) return res.status(403).json({ success: false, message: 'You do not own this organization' });

        const { data: reviewed, error } = await supabase
            .from('project_submissions')
            .update({
                status,
                feedback: typeof feedback === 'string' ? feedback.trim().slice(0, 2000) : null,
                reviewed_by: req.user.id,
                reviewed_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            })
            .eq('id', submissionId)
            .select('*')
            .single();

        if (error) throw error;
        return res.json({ success: true, message: 'Submission reviewed', submission: reviewed });
    } catch (error) {
        console.error('review submission error:', error);
        return res.status(500).json({ success: false, message: error.message || 'Internal server error' });
    }
};
