from fastapi import FastAPI, HTTPException, Depends, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import json

from fastapi.responses import StreamingResponse
from backend.database import engine, Base, SessionLocal
from backend import models
from sqlalchemy.orm import Session
from pypdf import PdfReader
from io import BytesIO

Base.metadata.create_all(bind=engine)
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

app = FastAPI(
    title="MyGPT API",
    description="Backend API for MyGPT AI Assistant",
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["Content-Type"],
)

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL_NAME = "mygpt"


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    chat_id: int | None = None


@app.get("/")
async def home():
    return {"project": "MyGPT", "status": "running"}


@app.get("/health")
async def health():
    return {
        "status": "healthy",
        "model": MODEL_NAME,
        "engine": "ollama"
    }


@app.post("/chat")
async def chat(
    request: ChatRequest,
    db: Session = Depends(get_db)
):
    if not request.messages:
        raise HTTPException(status_code=400, detail="Messages cannot be empty")

    last_user_message = next(
        (m for m in reversed(request.messages) if m.role == "user"),
        None
    )

    if not last_user_message:
        raise HTTPException(status_code=400, detail="No user message found")

    if request.chat_id is not None:
        chat_record = db.query(models.Chat).filter(
            models.Chat.id == request.chat_id
        ).first()

        if not chat_record:
            raise HTTPException(status_code=404, detail="Chat not found")
    else:
        chat_record = models.Chat(
            title=last_user_message.content[:35] or "New Chat"
        )
        db.add(chat_record)
        db.commit()
        db.refresh(chat_record)

    payload = {
        "model": MODEL_NAME,
        "messages": [m.model_dump() for m in request.messages],
        "stream": True
    }

   
    async def generate():
        full_reply = ""

        try:
            async with httpx.AsyncClient(timeout=180.0) as client:
                async with client.stream(
                    "POST", OLLAMA_URL, json=payload
                ) as response:

                    response.raise_for_status()

                    async for line in response.aiter_lines():
                        if not line:
                            continue

                        chunk = json.loads(line)
                        token = chunk.get("message", {}).get("content", "")

                        if token:
                            full_reply += token
                            yield f"data: {json.dumps({'token': token})}\n\n"

            db.add(models.Message(
                chat_id=chat_record.id,
                role="user",
                content=last_user_message.content
            ))

            db.add(models.Message(
                chat_id=chat_record.id,
                role="assistant",
                content=full_reply
            ))

            db.commit()

            yield f"data: {json.dumps({'done': True, 'chat_id': chat_record.id})}\n\n"

        except Exception:
            db.rollback()
            yield f"data: {json.dumps({'error': 'Something went wrong while generating the response. Please try again.'})}\n\n"

        finally:
            db.close()
    return StreamingResponse(
        generate(),
        media_type="text/event-stream"
    )        



@app.get("/chats")
async def get_chats(db: Session = Depends(get_db)):
    chats = (
        db.query(models.Chat)
        .order_by(models.Chat.created_at.desc())
        .all()
    )

    return [
        {
            "id": chat.id,
            "title": chat.title,
            "created_at": chat.created_at.isoformat()
        }
        for chat in chats
    ]


@app.get("/chats/{chat_id}")
async def get_chat(chat_id: int, db: Session = Depends(get_db)):
    chat = db.query(models.Chat).filter(
        models.Chat.id == chat_id
    ).first()

    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    return {
        "id": chat.id,
        "title": chat.title,
        "messages": [
            {
                "role": message.role,
                "content": message.content
            }
            for message in chat.messages
        ]
    }

@app.delete("/chats/{chat_id}")
async def delete_chat(
    chat_id: int,
    db: Session = Depends(get_db)
):
    chat = db.query(models.Chat).filter(
        models.Chat.id == chat_id
    ).first()

    if not chat:
        raise HTTPException(
            status_code=404,
            detail="Chat not found"
        )

    db.delete(chat)
    db.commit()

    return {
        "message": "Chat deleted successfully",
        "chat_id": chat_id
    }

class RenameChatRequest(BaseModel):
    title: str


@app.patch("/chats/{chat_id}")
async def rename_chat(
    chat_id: int,
    request: RenameChatRequest,
    db: Session = Depends(get_db)
):
    chat = db.query(models.Chat).filter(
        models.Chat.id == chat_id
    ).first()

    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    new_title = request.title.strip()

    if not new_title:
        raise HTTPException(status_code=400, detail="Title cannot be empty")

    chat.title = new_title[:200]
    db.commit()

    return {
        "message": "Chat renamed successfully",
        "id": chat.id,
        "title": chat.title
    }


@app.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    MAX_FILE_SIZE = 10 * 1024 * 1024
    MAX_PDF_PAGES = 100
    MAX_TEXT_CHARS = 500_000

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No filename provided"
        )

    extension = file.filename.rsplit(".", 1)[-1].lower()

    if extension not in ["pdf", "txt"]:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and TXT files are supported"
        )

    try:
        content = await file.read(MAX_FILE_SIZE + 1)

        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size must be below 10 MB"
            )

        if not content:
            raise HTTPException(
                status_code=400,
                detail="File is empty"
            )

        if extension == "txt":
            text = content.decode("utf-8-sig")

        else:
            if not content.startswith(b"%PDF-"):
                raise HTTPException(
                    status_code=400,
                    detail="Invalid PDF file"
                )

            reader = PdfReader(BytesIO(content), strict=True)

            if reader.is_encrypted:
                raise HTTPException(
                    status_code=400,
                    detail="Password-protected PDFs are not supported"
                )

            if len(reader.pages) > MAX_PDF_PAGES:
                raise HTTPException(
                    status_code=400,
                    detail="PDF exceeds the 100-page limit"
                )

            extracted_pages = []

            for page in reader.pages:
                extracted_pages.append(page.extract_text() or "")

                if sum(map(len, extracted_pages)) > MAX_TEXT_CHARS:
                    raise HTTPException(
                        status_code=413,
                        detail="Extracted text exceeds the allowed limit"
                    )

            text = "\n".join(extracted_pages)

    except HTTPException:
        raise

    except UnicodeDecodeError:
        raise HTTPException(
            status_code=400,
            detail="TXT file must use valid UTF-8 encoding"
        )

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Unable to read this document"
        )

    if not text.strip():
        raise HTTPException(
            status_code=400,
            detail="No readable text found in document"
        )

    return {
        "filename": file.filename.rsplit("/", 1)[-1].rsplit("\\", 1)[-1],
        "characters": len(text),
        "text": text
    }
