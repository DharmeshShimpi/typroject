import { supabase } from '../supabaseClient.js';

export const joinOrganization = async (req, res) => {
    try {
        const studentId = req.user.id;
        const { orgCode } = req.body;
        const normalizedOrgCode = String(orgCode)
        if (!orgCode) {
            return res.status(400).json({
                success: false,
                message: "Organization code is required"
            });
        }
        //only student can join
        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({
                success: false,
                message: "Only students can join organizations"
            });
        }

        const { data: organization, error: orgError } = await supabase
            .from('organizations')
            .select('*')
            .eq('join_code', normalizedOrgCode)
            .maybeSingle();
        if (orgError) {
            return res.status(400).json({
                success: false,
                message: orgError.message
            });
        }
        //if no found any organization match
        if (!organization) {
            return res.status(404).json({
                success: false,
                message: "Organization not found"
            });
        }

        const { data: existingMembership, error: memberCheckError } = await supabase
            .from('organization_members')
            .select('id')
            .eq('organization_id', organization.id)
            .eq('student_id', studentId)
            .maybeSingle();
        if (memberCheckError) {
            return res.status(400).json({
                success: false,
                message: memberCheckError.message
            });
        }
        if (existingMembership) {
            return res.status(400).json({
                success: false,
                message: "You are already a member of this organization"
            });
        }

        //insert student into organization member table
        const { data: membership, error: insertError } = await supabase
            .from('organization_members')
            .insert([{
                organization_id: organization.id,
                student_id: studentId
            }])
            .select()
            .single();
        if (insertError) {
            return res.status(400).json({
                success: false,
                message: insertError.message
            });
        }

        return res.status(200).json({
            success: true,
            message: "Successfully joined the organization",
            organization: organization,
            membership: membership
        });
    } catch (err) {
        console.error("Join organization error:", err);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const getMyOrganizations = async (req, res) => {
    try {
        const { data: memberships, error } = await supabase
            .from('organization_members')
            .select(`id,joined_at,organizations(id,name,description,department,academic_year,join_code)`)
            .eq('student_id', req.user.id);
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        const organizations = memberships.map((membership) => ({
            ...membership.organizations,
            joined_at: membership.joined_at
        }));
        return res.status(200).json({
            success: true,
            organizations
        });

    } catch (error) {
        console.error("get organization error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Internal server error"
        });

    }
};

export const createGroup = async (req, res) => {
    try {
        const student_id = req.user.id;
        const { organization_id, project_title, name, group_name, description } = req.body;
        const finalGroupName = (name || group_name || '').trim();
        const finalProjectTitle = (project_title || '').trim();
        const finalDescription = typeof description === 'string' ? description.trim() : '';

        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({
                success: false,
                message: 'Only students can create projects'
            });
        }

        if (!organization_id || !finalProjectTitle || !finalGroupName) {
            return res.status(400).json({
                success: false,
                message: "Organization ID, project title, and group name are required"
            });
        }
        if (finalProjectTitle.length > 120 || finalGroupName.length > 80 || finalDescription.length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Project title, group name, or description is too long"
            });
        }

        const { data: membership, error: membershipError } = await supabase
            .from('organization_members')
            .select('id')
            .eq('organization_id', organization_id)
            .eq('student_id', student_id)
            .maybeSingle();
        if (membershipError) {
            return res.status(400).json({
                success: false,
                message: membershipError.message
            });
        }
        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "You must join the organization"
            });
        }

        const { data: existingMembership, error: existingMembershipError } = await supabase
            .from('group_members')
            .select('id')
            .eq('organization_id', organization_id)
            .eq('student_id', student_id)
            .maybeSingle();

        if (existingMembershipError) {
            return res.status(400).json({
                success: false,
                message: existingMembershipError.message
            });
        }
        if (existingMembership) {
            return res.status(400).json({
                success: false,
                message: "You already belong to a project group in this organization"
            });
        }

        const { data: existingProject, error: existingProjectError } = await supabase
            .from('student_groups')
            .select('id')
            .eq('organization_id', organization_id)
            .eq('created_by', student_id)
            .maybeSingle();

        if (existingProjectError) {
            return res.status(400).json({
                success: false,
                message: existingProjectError.message
            });
        }
        if (existingProject) {
            return res.status(400).json({
                success: false,
                message: "You have already created a project in this organization"
            });
        }

        const { data: group, error: groupError } = await supabase
            .from('student_groups')
            .insert([{
                organization_id: organization_id,
                name: finalGroupName,
                project_title: finalProjectTitle,
                description: finalDescription || null,
                created_by: student_id
            }])
            .select().single();
        if (groupError) {
            return res.status(400).json({
                success: false,
                message: groupError.message
            });
        }

        // add leader to group_members table
        const { error: memberError } = await supabase
            .from('group_members').insert([{
                group_id: group.id,
                student_id: student_id,
                organization_id: organization_id
            }]);
        if (memberError) {
            await supabase
                .from('student_groups')
                .delete()
                .eq('id', group.id);
            return res.status(400).json({
                success: false,
                message: memberError.message
            });
        }
        return res.status(201).json({
            success: true,
            message: "Project created successfully",
            group,
            isLeader: true,
            members: [{
                id: student_id,
                name: req.user.user_metadata?.name || 'Student',
                rollno: req.user.user_metadata?.rollno || '',
                isLeader: true
            }]
        });

    } catch (error) {
        console.error("create group error:", error);
        return res.status(500).json({
            success: false,
            message: "internal server error"
        });
    }
};

export const getMyProject = async (req, res) => {
    try {
        const student_id = req.user.id;
        const { organizationId } = req.params;

        if (!organizationId) {
            return res.status(400).json({
                success: false,
                message: "Organization ID is required"
            });
        }

        // 1. Check if the student is a member of any group in this organization (via group_members)
        const { data: membershipRow, error: membershipError } = await supabase
            .from('group_members')
            .select('group_id')
            .eq('organization_id', organizationId)
            .eq('student_id', student_id)
            .maybeSingle();

        if (membershipError) {
            return res.status(400).json({
                success: false,
                message: membershipError.message
            });
        }

        let groupId = membershipRow ? membershipRow.group_id : null;

        // 2. Fallback check: if not in group_members, check if student created a group
        if (!groupId) {
            const { data: createdGroup, error: createdError } = await supabase
                .from('student_groups')
                .select('id')
                .eq('organization_id', organizationId)
                .eq('created_by', student_id)
                .maybeSingle();

            if (createdError) {
                return res.status(400).json({
                    success: false,
                    message: createdError.message
                });
            }

            if (createdGroup) {
                groupId = createdGroup.id;
            }
        }

        if (groupId) {
            const { data: group, error: groupError } = await supabase
                .from('student_groups')
                .select('*')
                .eq('id', groupId)
                .maybeSingle();

            if (groupError || !group) {
                return res.status(400).json({
                    success: false,
                    message: groupError ? groupError.message : 'Project not found'
                });
            }

            const { data: memberRows } = await supabase
                .from('group_members')
                .select('student_id')
                .eq('group_id', group.id);

            let members = [];
            if (memberRows && memberRows.length > 0) {
                const studentIds = memberRows.map(m => m.student_id);
                const { data: profiles } = await supabase
                    .from('student_profiles')
                    .select('id, name, rollno')
                    .in('id', studentIds);

                members = (profiles || []).map(p => ({
                    id: p.id,
                    name: p.name,
                    rollno: p.rollno,
                    isLeader: p.id === group.created_by
                }));

                // Fallback if profiles is empty or table doesn't have names
                if (members.length === 0) {
                    members = memberRows.map(m => ({
                        id: m.student_id,
                        name: m.student_id === student_id ? (req.user.user_metadata?.name || 'You') : 'Student',
                        rollno: m.student_id === student_id ? (req.user.user_metadata?.rollno || '') : '',
                        isLeader: m.student_id === group.created_by
                    }));
                }
            } else {
                members = [{
                    id: student_id,
                    name: req.user.user_metadata?.name || 'Student',
                    rollno: req.user.user_metadata?.rollno || '',
                    isLeader: student_id === group.created_by
                }];
            }

            const isLeader = group.created_by === student_id;

            return res.status(200).json({
                success: true,
                hasProject: true,
                project: group,
                isLeader,
                members
            });
        }

        return res.status(200).json({
            success: true,
            hasProject: false,
            project: null
        });

    } catch (error) {
        console.error("get my project error:", error);
        return res.status(500).json({
            success: false,
            message: "internal server error"
        });
    }
};

export const getOrganizationDetails = async (req, res) => {

    try {
        const studentId = req.user.id;
        const { organizationId } = req.params;
        if (!organizationId) {
            return res.status(400).json({
                success: false,
                message: "Organization id is required"
            });
        }

        const { data: membership, error: membershipError } = await supabase
            .from('organization_members')
            .select('id')
            .eq('organization_id', organizationId)
            .eq('student_id', studentId)
            .maybeSingle();
        if (membershipError) {
            return res.status(400).json({
                success: false,
                message: membershipError.message
            });
        }

        if (!membership) {
            return res.status(403).json({
                success: false,
                message: "you are not member of this organization"
            });
        }

        const { data: organization, error: orgError } = await supabase
            .from('organizations')
            .select('*')
            .eq('id', organizationId)
            .single();
        if (orgError) {
            return res.status(404).json({
                success: false,
                message: orgError.message
            });
        }

        const { data: members, error: memberError } = await supabase
            .from('organization_members')
            .select('student_id,joined_at')
            .eq('organization_id', organizationId);
        if (memberError) {
            return res.status(404).json({
                success: false,
                message: memberError.message
            });
        }
        return res.status(200).json({
            success: true,
            organization,
            members
        });
    }
    catch (error) {
        console.error("get organization details error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal Server Error "
        });
    }
};
export const getInviteableStudents = async (req, res) => {
    try {
        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({
                success: false,
                message: "only students can invite group members"
            });
        }
        const { organizationId } = req.params;
        const { data: group, error: grouperror } = await supabase.from('student_groups').select('id').eq('organization_id', organizationId).eq('created_by', req.user.id).maybeSingle();
        if (grouperror) {
            return res.status(400).json({
                success: false,
                message: grouperror.message
            });
        }
        if (!group) {
            return res.status(403).json({
                success: false,
                message: 'only the group leader can invite students'
            });
        }
        const { data: organizationMembers, error: organizationError } = await supabase.from('organization_members').select('student_id').eq('organization_id', organizationId);
        if (organizationError) {
            return res.status(400).json({
                success: false,
                message: organizationError.message
            });
        }
        const [
            { data: groupMembers, error: groupMembersError },
            { data: pendingInvitations, error: invitationError }
        ] = await Promise.all([supabase.from('group_members').select('student_id').eq('organization_id', organizationId),
        supabase.from('group_invitations').select('invited_student_id').eq('organization_id', organizationId).eq('status', 'pending')
        ]);
        if (groupMembersError || invitationError) {
            return res.status(400).json({
                success: false,
                message: groupMembersError?.message || invitationError.message
            });

        }
        const unavailableIds = new Set([...groupMembers.map((member) => member.student_id),
        ...pendingInvitations.map((invitations) => invitations.invited_student_id)
        ]);
        const eligibleIds = organizationMembers.map((member) => member.student_id).filter((studentid) => !unavailableIds.has(studentid));
        if (eligibleIds.length === 0) {
            return res.status(200).json({ success: true, students: [] });

        }
        const { data: students, error: profileError } = await supabase.from('student_profiles')
            .select('id,name,rollno').in('id', eligibleIds);

        if (profileError) {
            return res.status(400).json({
                success: false,
                message: profileError.message
            });
        }
        return res.status(200).json({
            success: true, students
        });
    } catch (error) {
        console.error('get inviteable students error:', error);
        return res.status(500).json({
            success: false,
            message: 'internal server error'
        });
    }
};
export const inviteStudentToGroup = async (req, res) => {
    try {
        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({
                success: false,
                message: 'only students can invite group members'
            });
        }
        const { groupId } = req.params;
        const { studentId } = req.body;
        if (studentId === req.user.id || !studentId) {
            return res.status(403).json({
                success: false,
                message: 'select another student to invite'
            });
        }
        const { data: group, error: groupError } = await supabase.from('student_groups').select('id,organization_id,created_by,max_members').eq('id', groupId).maybeSingle();
        if (groupError) {
            return res.status(400).json({
                success: false,
                message: groupError.message
            });
        }
        if (!group || group.created_by !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'only the group leader can invite studnts'
            });
        }
        const { data: organizationMembership, error: organizationError } = await supabase.from('organization_members').select('id').eq('organization_id', group.organization_id).eq('student_id', studentId).maybeSingle();
        if (organizationError) {
            return res.status(400).json({
                success: false,
                message: organizationError.message
            });
        }
        if (!organizationMembership) {
            return res.status(400).json({
                success: false,
                message: 'this student is not a member of the organization'
            });

        }
        const [
            { data: existingGroupMembership, error: membershipError },
            { data: existingInvitation, error: invitationCheckError },
            { data: currentMembers, error: membersError },
            { data: pendingInvitations, error: pendingError }
        ] = await Promise.all([
            supabase
                .from('group_members')
                .select('id')
                .eq('organization_id', group.organization_id)
                .eq('student_id', studentId)
                .maybeSingle(),
            supabase
                .from('group_invitations')
                .select('id')
                .eq('organization_id', group.organization_id)
                .eq('invited_student_id', studentId)
                .eq('status', 'pending')
                .maybeSingle(),
            supabase
                .from('group_members')
                .select('id')
                .eq('group_id', group.id),
            supabase
                .from('group_invitations')
                .select('id')
                .eq('group_id', group.id)
                .eq('status', 'pending')
        ]);
        const queryError = membershipError || invitationCheckError || membersError || pendingError;
        if (queryError) {
            return res.status(400).json({
                success: false,
                message: queryError.message
            });
        }
        if (existingGroupMembership) {
            return res.status(409).json({
                success: false,
                message: 'This student already belongs to a project group'
            });
        }

        if (existingInvitation) {
            return res.status(409).json({
                success: false,
                message: 'This student already has a pending invitation'
            });
        }
        const maximumMembers = group.max_members || 3;
        if (currentMembers.length + pendingInvitations.length >= maximumMembers) {
            return res.status(409).json({
                success: false,
                message: 'Your group has no available spots'
            });
        }
        const { data: invitation, error: insertError } = await supabase
            .from('group_invitations')
            .insert([{
                group_id: group.id,
                organization_id: group.organization_id,
                invited_student_id: studentId,
                invited_by: req.user.id
            }])
            .select('id')
            .single();

        if (insertError) {
            if (insertError.code === '23505') {
                return res.status(409).json({
                    success: false,
                    message: 'This student already has a pending invitation'
                });
            }
            return res.status(400).json({
                success: false,
                message: insertError.message
            });
        }
        return res.status(201).json({
            success: true,
            message: 'Invitation sent successfully',
            invitation
        });
    }
    catch (error) {
        console.error('Invite student error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });

    }
}
export const getMyGroupInvitations = async (req, res) => {
    try {


        const { data: invitations, error: invitationError } = await supabase.from('group_invitations')
            .select('id,group_id,organization_id,invited_by,created_at')
            .eq('invited_student_id', req.user.id)
            .eq('status', 'pending').order('created_at', { ascending: false });
        if (invitationError) {
            return res.status(400).json({
                success: false,
                message: invitationError.message
            });
        }
        if (invitations.length === 0) {
            return res.status(200).json({
                success: true, invitations: []
            });
        }
        const groupIds = [...new Set(invitations.map((invitation) => invitation.group_id))];
        const organizationIds = [...new Set(invitations.map((invitation) => invitation.organization_id))];
        const inviterIds = [...new Set(invitations.map((invitation) => invitation.invited_by))];
        const [
            { data: groups, error: groupsError },
            { data: organizations, error: organizationsError }
        ] = await Promise.all([
            supabase.from('student_groups')
                .select('id, name, project_title')
                .in('id', groupIds),
            supabase.from('organizations')
                .select('id, name')
                .in('id', organizationIds)
        ]);

        if (groupsError || organizationsError) {
            return res.status(400).json({
                success: false,
                message: groupsError?.message || organizationsError?.message
            });
        }

        // Try getting profile names, but do not fail if student_profiles table does not exist
        let inviters = [];
        try {
            const { data: inviterProfiles } = await supabase
                .from('student_profiles')
                .select('id, name')
                .in('id', inviterIds);
            if (inviterProfiles) inviters = inviterProfiles;
        } catch (e) {
            // ignore profile error
        }

        // Maps let us match each invitation to its related records by ID.
        const groupsById = new Map((groups || []).map((group) => [group.id, group]));
        const organizationsById = new Map(
            (organizations || []).map((organization) => [organization.id, organization])
        );
        const invitersById = new Map((inviters || []).map((inviter) => [inviter.id, inviter]));

        // Return each invitation with the details the dashboard needs to display.
        const invitationsWithDetails = invitations.map((invitation) => ({
            ...invitation,
            group: groupsById.get(invitation.group_id),
            organization: organizationsById.get(invitation.organization_id),
            inviter: invitersById.get(invitation.invited_by) || { name: 'Student' }
        }));

        return res.status(200).json({
            success: true,
            invitations: invitationsWithDetails
        });

    } catch (error) {
        // Log unexpected server errors and send a generic response to the client.
        console.error('Get group invitations error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};
export const respondToGroupInvitation = async (req, res) => {
    try {
        if (req.user.user_metadata?.role !== 'student') {
            return res.status(403).json({
                success: false,
                message: 'Only students can respond to group invitations'
            });  }
        const { invitationId } = req.params;
        const { action } = req.body;
        if (!['accept', 'decline'].includes(action)) {
            return res.status(400).json({
                success: false,
                message: 'Action must be accept or decline'
            }); }
        // Only allow this student to respond to their own pending invitation.
        const { data: invitation, error: invitationError } = await supabase
            .from('group_invitations').select('id, group_id, organization_id').eq('id', invitationId).eq('invited_student_id', req.user.id).eq('status', 'pending').maybeSingle();
        if (invitationError) {
            return res.status(400).json({
                success: false,
                message: invitationError.message
            });}
        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: 'Pending invitation not found'
            });}
        if (action === 'decline') {
            const { data: updatedInvitation, error: updateError } = await supabase
                .from('group_invitations')
                .update({
                    status: 'declined',
                    responded_at: new Date().toISOString()
                })
                .eq('id', invitation.id)
                .eq('invited_student_id', req.user.id)
                .eq('status', 'pending')
                .select('id')
                .maybeSingle();
            if (updateError) {
                return res.status(400).json({
                    success: false,
                    message: updateError.message
                }); }
            if (!updatedInvitation) {
                return res.status(409).json({
                    success: false,
                    message: 'This invitation has already been answered'
                });
            }
            return res.status(200).json({
                success: true,
                message: 'Invitation declined'
            });
        }
        const { data: group, error: groupError } = await supabase
            .from('student_groups')
            .select('id, max_members')
            .eq('id', invitation.group_id)
            .maybeSingle();
        if (groupError) {
            return res.status(400).json({
                success: false,
                message: groupError.message
            });
        }
        if (!group) {
            return res.status(404).json({
                success: false,
                message: 'Project group not found'
            });
        }
        const { count: memberCount, error: countError } = await supabase
            .from('group_members')
            .select('id', { count: 'exact', head: true })
            .eq('group_id', group.id);

        if (countError) {
            return res.status(400).json({
                success: false,
                message: countError.message
            });
        }
        const maxMembers = group.max_members || 3;
        if (memberCount >= maxMembers) {
            return res.status(409).json({
                success: false,
                message: 'This group is already full'
            });
        }
        const { data: newMembership, error: insertError } = await supabase
            .from('group_members')
            .insert({
                group_id: group.id,
                organization_id: invitation.organization_id,
                student_id: req.user.id
            })
            .select('id')
            .single();
        if (insertError) {
            return res.status(409).json({
                success: false,
                message: insertError.message
            });
        }
        const { data: updatedInvitation, error: updateError } = await supabase
            .from('group_invitations')
            .update({
                status: 'accepted',
                responded_at: new Date().toISOString()
            })
            .eq('id', invitation.id)
            .eq('invited_student_id', req.user.id)
            .eq('status', 'pending')
            .select('id')
            .maybeSingle();
        if (updateError || !updatedInvitation) {
            // Remove the membership if the invitation could not be updated.
            const { error: rollbackError } = await supabase
                .from('group_members')
                .delete()
                .eq('id', newMembership.id);

            if (rollbackError) {
                console.error('Could not undo group membership:', rollbackError);
                return res.status(500).json({
                    success: false,
                    message: 'Invitation update failed and membership cleanup also failed'
                });
            }
            return res.status(updateError ? 400 : 409).json({
                success: false,
                message: updateError?.message || 'This invitation has already been answered'
            });
        }
        return res.status(200).json({
            success: true,
            message: 'Invitation accepted'
        });
    } catch (error) {
        console.error('Respond to group invitation error:', error);
        return res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
};