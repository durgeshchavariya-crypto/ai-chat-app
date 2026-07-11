require("dotenv").config();
const express = require("express");
const cors = require("cors");
const OpenAI = require("openai");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

const groq = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

let sessions = {};

app.post("/api/chat", async (req, res) => {
  try {
    const { sessionId, message, systemPrompt } = req.body;

    if (!sessionId || !message) {
      return res.status(400).json({ error: "sessionId and message are required" });
    }

    if (!sessions[sessionId]) {
      sessions[sessionId] = {
        systemPrompt: systemPrompt || "You are a helpful assistant.",
        history: [],
      };
    }

    const session = sessions[sessionId];

    if (systemPrompt) {
      session.systemPrompt = systemPrompt;
    }

    session.history.push({ role: "user", content: message });

    const messages = [
      { role: "system", content: session.systemPrompt },
      ...session.history,
    ];

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages,
    });

    const reply = completion.choices[0].message.content;

    session.history.push({ role: "assistant", content: reply });

    res.status(200).json({ reply, sessionId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong generating a response" });
  }
});

app.post("/api/compare", async (req, res) => {
  try {
    const { message, systemPrompt } = req.body;

    if (!message) {
      return res.status(400).json({ error: "message is required" });
    }

    const prompt = systemPrompt || "You are a helpful assistant.";

    const [modelA, modelB] = await Promise.all([
      groq.chat.completions.create({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: message },
        ],
      }),
      groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: prompt },
          { role: "user", content: message },
        ],
      }),
    ]);

    res.status(200).json({
      modelA: { name: "Llama 3.3 70B", reply: modelA.choices[0].message.content },
      modelB: { name: "Llama 3.1 8B", reply: modelB.choices[0].message.content },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Something went wrong comparing models" });
  }
});

app.get("/", (req, res) => {
  res.send("AI Chat backend is running");
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});