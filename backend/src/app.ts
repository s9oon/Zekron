import express from 'express';
import cors from 'cors';

const app = express();

// Allows frontend to talk to other apps that have a different origin(domain)
app.use(cors());

app.get('/', (req, res) => {
    res.json({ msg: 'Hello World' });
});

app.listen(3000, () => {
    console.log('Web server listening on port 3000');
});
