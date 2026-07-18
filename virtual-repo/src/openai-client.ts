import OpenAI from "openai";

// Initializing the OpenAI SDK client.
// WARNING: Do not share or commit this file with raw secret API keys.
export const openai = new OpenAI({
  apiKey: "sk-proj-PROJ123456789abcdeFGHIJklmnopqrstuvwxyz123456789ABCDEF",
  organization: "org-test123",
});

export async function runQuery() {
  const completion = await openai.chat.completions.create({
    model: "gpt-4o",
    messages: [{ role: "user", content: "Say Hello World!" }],
  });
  console.log("Result:", completion.choices[0].message.content);
}
