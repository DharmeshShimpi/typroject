import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoute.js';
import orgRoutes from './routes/orgRoute.js';
import studentRoutes from './routes/studentRoute.js';
import taskRoutes from './routes/taskRoute.js';
import submissionRoutes from './routes/submissionRoute.js';
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: "Backend running" });
});

app.get('/api/realtime-config', (req, res) => {
    const supabaseUrl = process.env.SUPABASE_URL;
    const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabasePublishableKey) {
        return res.status(500).json({
            success: false,
            message: 'Supabase Realtime configuration is missing'
        });
    }

    res.json({
        success: true,
        supabaseUrl,
        supabasePublishableKey
    });
});

// Authentication endpoint/route
app.use('/api/auth', authRoutes);

// organization endpoint
app.use('/api/organizations', orgRoutes);
 app.use('/api/students', studentRoutes);
 app.use('/api/tasks', taskRoutes);
 app.use('/api/submissions', submissionRoutes);
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});