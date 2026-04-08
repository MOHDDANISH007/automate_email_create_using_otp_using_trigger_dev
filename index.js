import express from 'express';
import expresssession from 'express-session';
import bodyParser from 'body-parser';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';


import {connectDB} from './config/db.config.js';
import userRoutes from './routes/user.route.js';

dotenv.config();
connectDB();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(expresssession({
    secret: 'your_secret_key',
    resave: false,
    saveUninitialized: true,
}));

app.use("/user", userRoutes);


app.get("/health", (req, res) => {
    res.status(200).json({ status: "ok" });
});

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
