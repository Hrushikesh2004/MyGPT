
const API_URL = "http://127.0.0.1:8000";

let chats = JSON.parse(localStorage.getItem("mygpt_chats") || "[]");
let currentChatId = null;
let isGenerating = false;

const fileInput = document.getElementById("file-input");

let uploadedDocumentText = "";
let uploadedFileName = "";

const attachmentPreview = document.getElementById("attachment-preview");
const attachmentName = document.getElementById("attachment-name");
const attachmentSize = document.getElementById("attachment-size");
const removeFileButton = document.getElementById("remove-file");

removeFileButton.addEventListener("click", () => {
    uploadedDocumentText = "";
    uploadedFileName = "";

    fileInput.value = "";
    attachmentPreview.style.display = "none";
});

fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];

    if (!file) return;

    uploadedDocumentText = "";
    uploadedFileName = "";

    const formData = new FormData();
    formData.append("file", file);

    try {
        const response = await fetch(`${API_URL}/upload`, {
            method: "POST",
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Upload failed");
        }

        uploadedDocumentText = data.text;
        uploadedFileName = data.filename;

        attachmentName.textContent = data.filename;

attachmentSize.textContent =
    (file.size / 1024).toFixed(1) + " KB";

attachmentPreview.style.display = "flex";

        alert(
            `${data.filename} uploaded successfully!\n` +
            `${data.characters} characters extracted.`
        );

    } catch (error) {
        alert("Upload error: " + error.message);
        uploadedDocumentText = "";
        uploadedFileName = "";
    }
});



const input = document.getElementById("message-input");
const sendButton = document.getElementById("send-button");
const messages = document.getElementById("messages");
const welcomeScreen = document.getElementById("welcome-screen");
const historyContainer = document.getElementById("chat-history");

function saveChats() {
    localStorage.setItem("mygpt_chats", JSON.stringify(chats));
}

function newChat() {
    currentChatId = null;

    messages.innerHTML = "";
    welcomeScreen.style.display = "block";

    input.value = "";
    input.style.height = "auto";
    input.focus();

    renderHistory();
}

async function renderHistory() {
    historyContainer.innerHTML = "";

    try {
        const response = await fetch(`${API_URL}/chats`);

        if (!response.ok) {
            throw new Error("Unable to load chat history");
        }

        const databaseChats = await response.json();

        databaseChats.forEach(dbChat => {
            let chat = chats.find(item => item.dbChatId === dbChat.id);

            if (!chat) {
                chat = {
                    id: dbChat.id,
                    dbChatId: dbChat.id,
                    title: dbChat.title,
                    messages: []
                };

                chats.push(chat);
            } else {
                chat.title = dbChat.title;
            }

            const button = document.createElement("button");
            button.className = "nav-item";
            button.textContent = "◷ " + chat.title;
            button.title = chat.title;
            const renameButton = document.createElement("span");

renameButton.textContent = " ✎";
renameButton.style.float = "right";
renameButton.style.cursor = "pointer";
renameButton.style.color = "#a78bfa";

renameButton.onclick = async (event) => {
    event.stopPropagation();

    const newTitle = prompt("Enter new chat title:", chat.title);

    if (!newTitle || !newTitle.trim()) return;

    try {
        if (chat.dbChatId) {
            const response = await fetch(
                `${API_URL}/chats/${chat.dbChatId}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        title: newTitle.trim()
                    })
                }
            );

            if (!response.ok) {
                throw new Error("Rename failed");
            }
        }

        chat.title = newTitle.trim().slice(0, 200);

        saveChats();
        renderHistory();

    } catch (error) {
        alert(error.message);
    }
};

button.appendChild(renameButton);
            const deleteButton = document.createElement("span");

deleteButton.textContent = " ×";
deleteButton.style.float = "right";
deleteButton.style.cursor = "pointer";
deleteButton.style.color = "#ff6b6b";

deleteButton.onclick = async (event) => {
    event.stopPropagation();

    if (!confirm("Delete this chat permanently?")) return;

    try {
        if (chat.dbChatId) {
            const response = await fetch(
                `${API_URL}/chats/${chat.dbChatId}`,
                { method: "DELETE" }
            );

            if (!response.ok) {
                throw new Error("Delete failed");
            }
        }

        chats = chats.filter(item => item.id !== chat.id);

        if (currentChatId === chat.id) {
            currentChatId = null;
            messages.innerHTML = "";
            welcomeScreen.style.display = "flex";
        }

        saveChats();
        renderHistory();

    } catch (error) {
        alert(error.message);
    }
};

button.appendChild(deleteButton);

            button.onclick = () => openChat(chat.id);

            historyContainer.appendChild(button);
        });

        saveChats();

    } catch (error) {
        console.error("Database history error:", error);
    }
}


async function openChat(id) {
    const chat = chats.find(item => item.id === id);
    if (!chat) return;

    currentChatId = id;
    messages.innerHTML = "";
    welcomeScreen.style.display = "none";

    try {
        if (chat.dbChatId) {
            const response = await fetch(
                `${API_URL}/chats/${chat.dbChatId}`
            );

            if (!response.ok) {
                throw new Error("Unable to load conversation");
            }

            const data = await response.json();

            chat.messages = data.messages;
            chat.title = data.title;
        }

        chat.messages.forEach(message => {
            addMessage(message.role, message.content);
        });

        saveChats();

    } catch (error) {
        console.error("Chat loading error:", error);
        addMessage("assistant", "Unable to load this conversation.");
    }
}

function createChat() {
    const chat = {
        id: Date.now().toString(),
        dbChatId: null,
        title: "New conversation",
        messages: []
    };

    chats.push(chat);
    currentChatId = chat.id;

    saveChats();
    renderHistory();

    return chat;
}

function addMessage(role, content) {
    const message = document.createElement("div");
    message.className = "message " + role;

    if (role === "assistant") {
        const label = document.createElement("div");
        label.className = "message-label";
        label.textContent = "MyGPT";
        message.appendChild(label);
    }

    const text = document.createElement("div");

    if (role === "assistant" && window.marked && window.DOMPurify) {
        const rawHTML = window.marked.parse(content);
        text.innerHTML = window.DOMPurify.sanitize(rawHTML);

        text.querySelectorAll("pre code").forEach(code => {
            const button = document.createElement("button");
            button.textContent = "Copy Code";
            button.className = "copy-code-btn";

            button.addEventListener("click", async () => {
                try {
                    await navigator.clipboard.writeText(code.innerText);
                    button.textContent = "Copied!";
                    setTimeout(() => {
                        button.textContent = "Copy Code";
                    }, 1500);
                } catch (error) {
                    button.textContent = "Copy failed!";
                }
            });

            code.parentElement.appendChild(button);
        });
    } else {
        text.textContent = content;
    }

    message.appendChild(text);
    messages.appendChild(message);

    document.getElementById("chat-area").scrollTop =
        document.getElementById("chat-area").scrollHeight;

    return message;
}



async function sendMessage() {
    const message = input.value.trim();

    if (!message || isGenerating) return;

    if (!currentChatId) {
        createChat();
    }

    const chat = chats.find(item => item.id === currentChatId);

    chat.messages.push({
        role: "user",
        content: message
    });

    if (chat.messages.length === 1) {
        chat.title = message.slice(0, 35);
    }

    welcomeScreen.style.display = "none";
    addMessage("user", message);

    input.value = "";
    input.style.height = "auto";

    const typingMessage = addMessage("assistant", "");
    const assistantText = typingMessage.lastElementChild;

    let fullReply = "";

    isGenerating = true;
    sendButton.disabled = true;

    try {
        const response = await fetch(`${API_URL}/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
           
body: JSON.stringify({
    messages: [
        ...(uploadedDocumentText ? [{
            role: "system",
            content: `The user uploaded a document named "${uploadedFileName}".

Use the following document as context when answering questions about it.
Base document-specific answers on its actual contents.
If information is not present, clearly say so.

DOCUMENT CONTENT:
${uploadedDocumentText}`
        }] : []),
        ...chat.messages
    ],
    chat_id: chat.dbChatId || null
})

        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || "Request failed");
        }

        if (!response.body) {
            throw new Error("Streaming is not supported");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let streamDone = false;

        while (!streamDone) {
            const { value, done } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, { stream: true });

            const events = buffer.split("\n\n");
            buffer = events.pop();

            for (const event of events) {
                const line = event
                    .split("\n")
                    .find(item => item.startsWith("data: "));

                if (!line) continue;

                const data = JSON.parse(line.slice(6));

                if (data.error) {
                    throw new Error(data.error);
                }

                if (data.token) {
                    fullReply += data.token;
                    assistantText.textContent = fullReply;

                    messages.scrollTop = messages.scrollHeight;
                }

                if (data.chat_id) {
                    chat.dbChatId = data.chat_id;
                }

                if (data.done) {
                    streamDone = true;
                }
            }
        }

        if (!streamDone) {
            throw new Error("Streaming ended unexpectedly");
        }

        if (!fullReply) {
            throw new Error("MyGPT returned an empty response");
        }

        if (window.marked && window.DOMPurify) {
            assistantText.innerHTML = DOMPurify.sanitize(
                marked.parse(fullReply)
            );

            assistantText.querySelectorAll("pre code").forEach(code => {
                const button = document.createElement("button");

                button.textContent = "Copy Code";
                button.className = "copy-code-btn";

                button.addEventListener("click", async () => {
                    try {
                        await navigator.clipboard.writeText(code.innerText);
                        button.textContent = "Copied!";

                        setTimeout(() => {
                            button.textContent = "Copy Code";
                        }, 1500);
                    } catch (error) {
                        button.textContent = "Copy failed!";
                    }
                });

                code.parentElement.appendChild(button);
            });
        }

        chat.messages.push({
            role: "assistant",
            content: fullReply
        });

    } catch (error) {
        assistantText.textContent = "Error: " + error.message;

    } finally {
        isGenerating = false;
        sendButton.disabled = false;

        saveChats();
        renderHistory();
    }
}
// Load saved chats when MyGPT opens
document.addEventListener("DOMContentLoaded", () => {
    renderHistory();
});