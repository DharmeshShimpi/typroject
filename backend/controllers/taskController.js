
import { supabase } from '../supabaseClient.js';

// GET all tasks of a project
export const getTasks = async (req, res) => {
    try {
        const { groupId } = req.params;

        const { data, error } = await supabase
            .from('project_tasks')
            .select('*')
            .eq('group_id', groupId)
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.json({ success: true, tasks: data });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// CREATE task
export const createTask = async (req, res) => {
    try {
        const { groupId } = req.params;
        const { title, description, status ,assigned_to} = req.body;

        if (!title?.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Task title is required'
            });
        }

        // Find project group and organization
        const { data: group, error: groupError } = await supabase
            .from('student_groups')
            .select('id, organization_id')
            .eq('id', groupId)
            .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                success: false,
                message: 'Project group not found'
            });
        }

        const validStatuses = ['todo', 'in_progress', 'completed'];

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task status'
            });
        }

        const { data, error } = await supabase
            .from('project_tasks')
            .insert([{
                group_id: group.id,
                organization_id: group.organization_id,
                title: title.trim(),
                description,
                status: status || 'todo',  assigned_to: assigned_to || null,
                created_by: req.user.id
            }])
            .select()
            .single();

        if (error) throw error;

        res.status(201).json({
            success: true,
            task: data
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// UPDATE task
export const updateTask = async (req, res) => {
    try {
        const { taskId } = req.params;
        const { title, description, status ,assigned_to} = req.body;

        const validStatuses = ['todo', 'in_progress', 'completed'];

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid task status'
            });
        }

        const updates = {
            updated_at: new Date().toISOString()
        };

        if (title !== undefined) updates.title = title.trim();
        if (description !== undefined) updates.description = description;
        if (status !== undefined) updates.status = status;
if (assigned_to !== undefined) {
    updates.assigned_to = assigned_to || null;
}
        const { data, error } = await supabase
            .from('project_tasks')
            .update(updates)
            .eq('id', taskId)
            .select()
            .single();

        if (error) throw error;

        res.json({ success: true, task: data });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

// DELETE task
export const deleteTask = async (req, res) => {
    try {
        const { taskId } = req.params;

        const { error } = await supabase
            .from('project_tasks')
            .delete()
            .eq('id', taskId);

        if (error) throw error;

        res.json({
            success: true,
            message: 'Task deleted successfully'
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
