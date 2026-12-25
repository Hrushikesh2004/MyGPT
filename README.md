# MyGPT – Local AI Assistant Web Application

MyGPT is a locally running AI assistant web application built using **Python, FastAPI, JavaScript, SQLite, and Ollama**.

It provides a modern chat interface powered by a locally hosted language model, with persistent conversations and document-based question answering.

## Features

- AI-powered conversations using Ollama
- Real-time streaming responses
- Persistent chat history using SQLite
- Create, rename, and delete conversations
- Markdown response rendering
- Code block formatting with copy functionality
- PDF and TXT document uploads
- Document-based question answering
- Dark-themed user interface

## Screenshots

### MyGPT Home Interface

![MyGPT Home Interface](docs/images/mygpt-home.png)

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| Frontend | HTML, CSS, JavaScript |
| Database | SQLite, SQLAlchemy |
| AI Runtime | Ollama |
| Language Model | Qwen2.5 1.5B (customized as MyGPT) |

## Project Structure

```text
MyGPT/
├── backend/
│   ├── database.py
│   ├── main.py
│   └── models.py
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── Modelfile
├── requirements.txt
├── README.md
├── .gitignore
└── ML training and evaluation scripts
```

## Prerequisites

- Python 3.10 or newer
- Git
- Ollama
- Windows, macOS, or Linux

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd MyGPT
```

### 2. Create a virtual environment

**Windows PowerShell:**

```powershell
python -m venv venv
venv\Scripts\activate
```

### 3. Install dependencies

```powershell
pip install -r requirements.txt
```

### 4. Download the base model

```powershell
ollama pull qwen2.5:1.5b
```

### 5. Create the customized MyGPT model

```powershell
ollama create mygpt -f Modelfile
```

### 6. Start the backend

```powershell
python -m uvicorn backend.main:app --reload
```

Backend: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### 7. Start the frontend

Open another terminal:

```powershell
python -m http.server 5500 --directory frontend
```

Open the application:

http://127.0.0.1:5500

## Current Limitations

- Designed primarily for local use.
- Requires Ollama and a compatible local language model.
- No user authentication or multi-user access control.
- Uploaded document context is temporary.
- AI responses may contain inaccuracies and should be verified.

## Security Notes

- Database files, model checkpoints, virtual environments, and local datasets are excluded from version control.
- The application is not currently configured for public production deployment.
- Do not expose the local Ollama service or backend directly to the public internet.

## Future Improvements

- Production deployment
- Authentication and user management
- Improved document processing
- Better AI response accuracy
- Automated testing
- Performance and security improvements

## Author

**Hrushikesh Nayak**

GitHub: https://github.com/Hrushikesh2004