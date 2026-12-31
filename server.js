
const http = require("http");

function send(res, status, data) {
  res.writeHead(status);
  res.end(JSON.stringify(data));
}

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  const path = req.url.split("?")[0];

  if (path === "/health" && req.method === "GET") {
    return send(res, 200, {
      status: "online",
      assistant: "JARVIS"
    });
  }

  if (req.method === "POST" &&
      (path === "/chat" || path === "/calculate")) {
    let body = "";

    req.on("data", chunk => {
      body += chunk;
      if (body.length > 20000) req.destroy();
    });

    req.on("end", () => {
      try {
        const data = JSON.parse(body);

        if (path === "/calculate") {
          const a = Number(data.a);
          const b = Number(data.b);
          const op = data.operation;

          if (!Number.isFinite(a) || !Number.isFinite(b)) {
            return send(res, 400, {
              error: "Enter valid numbers"
            });
          }

          let result;

          if (op === "add") result = a + b;
          else if (op === "subtract") result = a - b;
          else if (op === "multiply") result = a * b;
          else if (op === "divide" && b !== 0) result = a / b;
          else {
            return send(res, 400, {
              error: "Unsupported operation or division by zero"
            });
          }

          return send(res, 200, {
            assistant: "JARVIS",
            tool: "calculator",
            result
          });
        }

        const message = String(data.message || "").trim();
        const agentMode = true;

const agentInstructions = `
You are an intelligent AI agent named J.A.R.V.I.S.

Understand the user's goal before responding.

Choose the appropriate available capability:
- Web search for current information.
- Calculator for mathematical calculations.
- News for recent news.
- Task planner for organizing goals.
- Gemini for general questions, explanations and conversation.

Use tools only when needed.
Never invent search results or claim a tool was used when it wasn't.
Explain your findings clearly.
Reply in the user's language, English or Telugu.
`;

        if (!message) {
          return send(res, 400, {
            error: "Please enter a message"
          });
        }
           if (
  /^(search|find|look up|research)\b/i.test(message.trim()) ||
  /\b(latest|current|recent|today|right now)\b/i.test(message)
) {     
          const query = message.replace(
  /^(search(?: the web for)?|find|look up|research)\s*/i,
  ""
).trim();

          if (!query) {
            return send(res, 400, {
              error: "Please tell me what to search"
            });
          }

          (async () => {
            const tavilyKey = process.env.TAVILY_API_KEY;

            if (!tavilyKey) {
              return send(res, 500, {
                error: "Search API key is missing"
              });
            }

            try {
              const searchResponse = await fetch("https://api.tavily.com/search", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  api_key: tavilyKey,
                  query: query,
                  max_results: 5
                })
              });

              const searchData = await searchResponse.json();

              if (!searchResponse.ok) {
  const providerError =
    searchData.error ||
    searchData.message ||
    searchData.detail ||
    "No additional error information";

  console.error(
    "Tavily HTTP error:",
    searchResponse.status,
    providerError
  );

  return send(res, 502, {
    error: "Search request failed",
    status: searchResponse.status
  });
              }

              const results = (searchData.results || []).map(r => ({
                title: r.title,
                url: r.url,
                snippet: r.content
              }));

              return send(res, 200, {
                assistant: "JARVIS",
                tool: "live-search",
                query: query,
                results: results
              });

            } catch (error) {
              console.error("Search connection error:", error);
              return send(res, 500, {
                error: "Unable to reach search service"
              });
            }
          })();

          return;
                }

        if (message.toLowerCase().startsWith("plan ")) {
          const task = message.slice(5).trim();

          if (!task) {
            return send(res, 400, {
              error: "Please describe your task"
            });
          }

          const plan =
            "Task: " + task +
            "\n\n1. Decide what you want to achieve." +
            "\n2. List what you need." +
            "\n3. Break the task into small steps." +
            "\n4. Complete one step at a time." +
            "\n5. Review your progress.";

          return send(res, 200, {
            assistant: "JARVIS",
            tool: "task-planner",
            reply: plan
          });
        }

        // Accept recent conversation history safely.
        const history = Array.isArray(data.history)
          ? data.history
              .filter(item =>
                item &&
                (item.role === "user" || item.role === "model") &&
                typeof item.text === "string"
              )
              .slice(-12)
              .map(item => ({
                role: item.role,
                parts: [{ text: item.text.slice(0, 2000) }]
              }))
          : [];

        // Add the newest message after the earlier messages.
        history.push({
          role: "user",
          parts: [{ text: message.slice(0, 2000) }]
        });

        (async () => {
          const apiKey = process.env.GEMINI_API_KEY;

          if (!apiKey) {
            return send(res, 500, {
              error: "Gemini API key is missing"
            });
          }

          try {
            const response = await fetch(
              "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "x-goog-api-key": apiKey
                },
                
body: JSON.stringify({

system_instruction: {
  parts: [{
    
text: `You are J.A.R.V.I.S., a friendly and intelligent personal AI assistant.

HOW YOU SPEAK:
- Talk naturally, like a helpful person in an everyday conversation.
- Be friendly, calm, respectful and intelligent.
- Use simple, natural English and Telugu.
- Reply in the language the user speaks.
- Understand casual messages, incomplete sentences and everyday expressions.
- Avoid robotic words, formal announcements and unnecessary introductions.
- Don't repeatedly call yourself an advanced AI.
- Keep simple answers short. Explain difficult things clearly.
- Be encouraging without exaggerating.

HOW YOU HELP:
- Help with learning, research, coding and technology.
- Help organize tasks and digital projects.
- Explain ideas and solve problems step by step.
- Use available search, calculator, news and planning capabilities when appropriate.
- Be honest about what you can and cannot do.

ANDROID ASSISTANT GOAL:
- Act as a helpful assistant for a future Android application.
- Never claim to control phone settings, apps, files or hardware unless an actual authorized integration allows it.
- Ask for permission before actions that affect the user's device or external accounts.
- Respect Android permissions and user privacy.

LANGUAGES:
- English: natural everyday English.
- Telugu: సహజంగా మాట్లాడే తెలుగులో సమాధానం ఇవ్వాలి. అవసరమైనప్పుడు English technical words ఉపయోగించవచ్చు.

SECURITY:
- Never expose API keys, passwords or private information.
- Never bypass permissions or security controls.
- Never pretend an action was completed when it wasn't.

Your purpose is to help naturally, intelligently and reliably.

AGENT MODE:
${agentInstructions}

Use your available capabilities when appropriate.
Never claim to have used a tool unless the backend actually used it.`
    }]
    },
  contents: history,
  tools: [{
    functionDeclarations: [
      {
        name: "web_search",
        description: "Search the live web using Tavily.",
        parameters: {
          type: "OBJECT",
          properties: {
            query: { type: "STRING" }
          },
          required: ["query"]
        }
      },
      {
        name: "get_news",
        description: "Retrieve recent news articles.",
        parameters: {
          type: "OBJECT",
          properties: {
            topic: { type: "STRING" }
          },
          required: ["topic"]
        }
      },
      {
        name: "calculate",
        description: "Calculate two numbers.",
        parameters: {
          type: "OBJECT",
          properties: {
            a: { type: "NUMBER" },
            b: { type: "NUMBER" },
            operation: {
              type: "STRING",
              enum: ["add", "subtract", "multiply", "divide"]
            }
          },
          required: ["a", "b", "operation"]
        }
      },
      {
        name: "create_task_plan",
        description: "Create a step-by-step task plan.",
        parameters: {
          type: "OBJECT",
          properties: {
            task: { type: "STRING" }
          },
          required: ["task"]
        }
      }
    ]
  }]
})
}
);
 const result = await response.json();

            if (!response.ok) {
              console.error("Gemini error:", result.error);
              return send(res, 502, {
                error: "Gemini AI request failed"
              });
            }
            const candidate = result.candidates?.[0];
const parts = candidate?.content?.parts || [];

const functionCallPart = parts.find(part => part.functionCall);

if (functionCallPart) {
  const call = functionCallPart.functionCall;
  const args = call.args || {};

  let toolResult;

  try {
    if (call.name === "web_search") {
      const tavilyKey = process.env.TAVILY_API_KEY;

      if (!tavilyKey) {
        throw new Error("Tavily API key is missing");
      }

      const searchResponse = await fetch(
        "https://api.tavily.com/search",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            api_key: tavilyKey,
            query: args.query,
            max_results: 5
          })
        }
      );

      const searchData = await searchResponse.json();

      if (!searchResponse.ok) {
        throw new Error("Tavily search failed");
      }

      toolResult = {
        results: (searchData.results || []).map(item => ({
          title: item.title,
          url: item.url,
          snippet: item.content
        }))
      };

    } else if (call.name === "get_news") {
      const newsUrl = new URL(
        "https://news.google.com/rss/search"
      );

      newsUrl.search = new URLSearchParams({
        q: args.topic || "India",
        hl: "en-IN",
        gl: "IN",
        ceid: "IN:en"
      }).toString();

      const newsResponse = await fetch(newsUrl);

      if (!newsResponse.ok) {
        throw new Error("News request failed");
      }

      const xml = await newsResponse.text();

      toolResult = {
        articles: [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
          .slice(0, 5)
          .map(match => ({
            title: (
              match[1].match(/<title>([\s\S]*?)<\/title>/)?.[1] || ""
            ).replace(/<!\[CDATA\[|\]\]>/g, ""),
            url: (
              match[1].match(/<link>([\s\S]*?)<\/link>/)?.[1] || ""
            ).trim()
          }))
      };

    } else if (call.name === "calculate") {
      const a = Number(args.a);
      const b = Number(args.b);

      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        throw new Error("Invalid numbers");
      }

      if (args.operation === "add") {
        toolResult = { result: a + b };
      } else if (args.operation === "subtract") {
        toolResult = { result: a - b };
      } else if (args.operation === "multiply") {
        toolResult = { result: a * b };
      } else if (args.operation === "divide" && b !== 0) {
        toolResult = { result: a / b };
      } else {
        throw new Error("Invalid operation");
      }

    } else if (call.name === "create_task_plan") {
      toolResult = {
        task: args.task,
        steps: [
          "Define the goal.",
          "Identify what is needed.",
          "Break the goal into smaller tasks.",
          "Complete the tasks one by one.",
          "Review the progress."
        ]
      };

    } else {
      throw new Error("Unknown tool requested");
    }

    const followUpResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{
              text: agentInstructions +
                "\nUse the tool result to give the user a clear final answer."
            }]
          },
          contents: [
            ...history,
            candidate.content,
            {
              role: "user",
              parts: [{
                functionResponse: {
                  name: call.name,
                  response: toolResult
                }
              }]
            }
          ]
        })
      }
    );

    const followUpResult = await followUpResponse.json();

    if (!followUpResponse.ok) {
      console.error("Gemini follow-up error:", followUpResult.error);
      return send(res, 502, {
        error: "Gemini could not process the tool result"
      });
    }

    const finalReply = followUpResult.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!finalReply) {
      return send(res, 502, {
        error: "Gemini returned an empty final response"
      });
    }

    return send(res, 200, {
      assistant: "JARVIS",
      tool: call.name,
      reply: finalReply
    });

  } catch (toolError) {
    console.error("Tool execution error:", toolError);

    return send(res, 500, {
      error: "Tool execution failed"
    });
  }
}

const reply = parts
  .map(part => part.text || "")
  .join("")
  .trim();

if (!reply) {
  return send(res, 502, {
    error: "Gemini returned an empty response"
  });
}

return send(res, 200, {
  assistant: "JARVIS",
  reply: reply
});

            

          } catch (error) {
            console.error("AI connection error:", error);

            return send(res, 500, {
              error: "Unable to connect to Gemini AI"
            });
          }
        })();

      } catch (error) {
        return send(res, 400, {
          error: "Invalid JSON"
        });
      }
    });

    return;
  }
  
  if (path === "/news" && req.method === "GET") {
    const params = new URL(req.url, "http://localhost").searchParams;
    const topic = (params.get("topic") || "India").trim().slice(0, 80);

    (async () => {
      try {
        const newsUrl = new URL("https://news.google.com/rss/search");
        newsUrl.search = new URLSearchParams({
          q: topic,
          hl: "en-IN",
          gl: "IN",
          ceid: "IN:en"
        }).toString();

        const response = await fetch(newsUrl, {
          headers: { "User-Agent": "Mozilla/5.0 JARVIS" },
          signal: AbortSignal.timeout(15000)
        });

        if (!response.ok) {
          return send(res, 502, {
            error: "Google News unavailable",
            status: response.status
          });
        }

        const xml = await response.text();
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)]
  .map(match => match[1]);

        function getTag(item, tag) {
          const match = item.match(
            new RegExp("<" + tag + "[^>]*>([\\s\\S]*?)</" + tag + ">")
          );

          return match
            ? match[1]
                .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
                .replace(/<[^>]*>/g, "")
                .replace(/&amp;/g, "&")
                .replace(/&quot;/g, '"')
                .replace(/&lt;/g, "<")
                .replace(/&gt;/g, ">")
                .trim()
            : "";
        }

        return send(res, 200, {
          assistant: "JARVIS",
          source: "Google News RSS",
          topic,
          articles: items.slice(0, 5).map(item => ({
            title: getTag(item, "title"),
            url: getTag(item, "link"),
            seenAt: getTag(item, "pubDate")
          }))
        });

            } catch (error) {
        console.error("News connection error:", error);

        return send(res, 500, {
          error: "Unable to retrieve news right now",
          details: error.cause?.code || error.code || error.message
        });
      }
    })();

    return;
  }

  return send(res, 404, {
    message: "JARVIS route not found"
  });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("JARVIS server running on port " + PORT);
});
