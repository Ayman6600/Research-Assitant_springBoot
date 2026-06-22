import React, { useState, useRef, useEffect } from 'react';
import { Show, SignInButton, SignUpButton, UserButton, useUser } from "@clerk/react";
import { Send, Plus, Search, Bookmark, History, Copy, Check, MessageSquare, Volume2, Square, Trash2, Paperclip, X, BookOpen, Sparkles, Zap } from "lucide-react";

function App() {
  const { user } = useUser();

  const [chats, setChats] = useState([]);
  const [currentChatId, setCurrentChatId] = useState(null);
  const [input, setInput] = useState('');
  const [operation, setOperation] = useState('summarize');
  const [isLoading, setIsLoading] = useState(false);
  const [saved, setSaved] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load from local storage
  useEffect(() => {
    if (user) {
      const storedChats = JSON.parse(localStorage.getItem(`chat_sessions_v4_${user.id}`)) || [];
      const storedSaved = JSON.parse(localStorage.getItem(`chat_saved_v4_${user.id}`)) || [];
      setChats(storedChats);
      setSaved(storedSaved);
      if (storedChats.length > 0) {
        setCurrentChatId(storedChats[0].id);
      }
    }
  }, [user]);

  // Save to local storage whenever chats or saved change
  useEffect(() => {
    if (user) {
      localStorage.setItem(`chat_sessions_v4_${user.id}`, JSON.stringify(chats));
      localStorage.setItem(`chat_saved_v4_${user.id}`, JSON.stringify(saved));
    }
  }, [chats, saved, user]);

  const currentChat = chats.find(c => c.id === currentChatId) || { messages: [] };
  const messages = currentChat.messages;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 20 * 1024 * 1024) {
        alert("File size exceeds the 20MB limit.");
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((!input.trim() && !selectedFile) || isLoading) return;

    const displayContent = input.trim() 
      ? input + (selectedFile ? ` [File: ${selectedFile.name}]` : '')
      : `[Uploaded file: ${selectedFile.name}]`;

    const userMessage = { id: Date.now().toString(), role: 'user', content: displayContent };
    
    const currentInput = input;
    const currentFile = selectedFile;
    
    setInput('');
    setSelectedFile(null);
    setIsLoading(true);

    // Generate activeChatId synchronously and update currentChatId state immediately
    const isNewChat = !currentChatId;
    const activeChatId = currentChatId || Date.now().toString();
    if (isNewChat) {
      setCurrentChatId(activeChatId);
    }

    setChats(prev => {
      let updatedChats = [...prev];
      if (isNewChat) {
        updatedChats.unshift({
          id: activeChatId,
          title: currentInput.substring(0, 30) || (currentFile ? currentFile.name : 'New Chat'),
          messages: [userMessage],
          updatedAt: Date.now()
        });
      } else {
        const chatIndex = updatedChats.findIndex(c => c.id === activeChatId);
        if (chatIndex > -1) {
          updatedChats[chatIndex] = {
            ...updatedChats[chatIndex],
            messages: [...updatedChats[chatIndex].messages, userMessage],
            updatedAt: Date.now()
          };
          const [chat] = updatedChats.splice(chatIndex, 1);
          updatedChats.unshift(chat);
        }
      }
      return updatedChats;
    });

    try {
      const formData = new FormData();
      formData.append("content", currentInput);
      formData.append("operation", operation);
      if (currentFile) {
        formData.append("file", currentFile);
      }

      const apiBase = import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${apiBase}/api/research/process`, {
        method: 'POST',
        body: formData
      });
      
      const text = await res.text();
      const aiMessage = { id: (Date.now() + 1).toString(), role: 'ai', content: text };
      
      setChats(prev => {
        const updatedChats = [...prev];
        const chatIndex = updatedChats.findIndex(c => c.id === activeChatId);
        if (chatIndex > -1) {
          updatedChats[chatIndex] = {
            ...updatedChats[chatIndex],
            messages: [...updatedChats[chatIndex].messages, aiMessage],
            updatedAt: Date.now()
          };
        }
        return updatedChats;
      });
    } catch (err) {
      const errorMessage = { id: (Date.now() + 1).toString(), role: 'ai', content: "Failed to connect to the server." };
      setChats(prev => {
        const updatedChats = [...prev];
        const chatIndex = updatedChats.findIndex(c => c.id === activeChatId);
        if (chatIndex > -1) {
          updatedChats[chatIndex] = {
            ...updatedChats[chatIndex],
            messages: [...updatedChats[chatIndex].messages, errorMessage],
            updatedAt: Date.now()
          };
        }
        return updatedChats;
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id, text, isSavedItem = false) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    if (isSavedItem) {
      alert("Saved content copied to clipboard!");
    }
  };

  const handleSave = (msg) => {
    setSaved(prev => {
      if (prev.find(item => item.id === msg.id)) return prev;
      return [...prev, msg];
    });
    alert("Response successfully added to your Saved Content!");
  };

  const handleDeleteSaved = (e, id) => {
    e.stopPropagation();
    setSaved(prev => prev.filter(item => item.id !== id));
  };

  const handleDeleteChat = (e, id) => {
    e.stopPropagation();
    setChats(prev => prev.filter(item => item.id !== id));
    if (currentChatId === id) setCurrentChatId(null);
  };

  const handleNewChat = () => {
    setCurrentChatId(null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleSpeak = (id, text) => {
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="app-container">
      {!user ? (
        <div className="landing-page">
          <div className="bg-blob blob-1"></div>
          <div className="bg-blob blob-2"></div>
          <div className="bg-blob blob-3"></div>
          
          <div className="bg-marquee-line">
            <span>R E S E A R C H &nbsp;&nbsp;&nbsp;&nbsp; A S S I S T A N T &nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>R E S E A R C H &nbsp;&nbsp;&nbsp;&nbsp; A S S I S T A N T &nbsp;&nbsp;&nbsp;&nbsp;</span>
          </div>
          
          <div className="landing-hero">
            <h1>Research Assistant</h1>
            <p>Your premium intelligent research assistant. Sign in to start analyzing, summarizing, and discovering insights.</p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', marginTop: '1.5rem' }}>
              <SignInButton mode="modal">
                <button className="sign-in-btn">Get Started</button>
              </SignInButton>
            </div>
          </div>

          <div className="landing-section">
            <h2 className="section-title">Why Use Research Assistant?</h2>
            <div className="info-cards">
              <div className="info-card">
                <div className="info-card-icon">
                  <Sparkles size={24} />
                </div>
                <h3>Intelligent Summaries</h3>
                <p>Instantly extract key takeaways, core arguments, and critical details from any text or document.</p>
              </div>
              <div className="info-card">
                <div className="info-card-icon">
                  <BookOpen size={24} />
                </div>
                <h3>Deep Insight Discovery</h3>
                <p>Uncover hidden patterns, cross-reference topics, and expand your understanding with AI recommendations.</p>
              </div>
              <div className="info-card">
                <div className="info-card-icon">
                  <Zap size={24} />
                </div>
                <h3>Effortless Workflow</h3>
                <p>Save research notes, manage multiple sessions, and copy or read aloud summaries with a single click.</p>
              </div>
            </div>
          </div>

          <div className="landing-section">
            <h2 className="section-title">How It Works</h2>
            <div className="steps-container">
              <div className="step-card">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h3>Input Content</h3>
                  <p>Paste text, ask custom questions, or upload files like PDF, TXT, DOCX, and spreadsheets (up to 20MB).</p>
                </div>
              </div>
              <div className="step-card">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h3>Select Operation</h3>
                  <p>Choose "Summarize Content" for rapid overviews or "Suggest Related Topics" to broaden your research scope.</p>
                </div>
              </div>
              <div className="step-card">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h3>Analyze & Save</h3>
                  <p>Review the AI response, listen to it using text-to-speech, and save key outputs directly to your workspace.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="app-layout">
          {/* Sidebar */}
          <aside className="sidebar">
            <div className="sidebar-header">
              <span className="sidebar-title">
                <Bookmark size={20} />
                Research Assistant
              </span>
            </div>
            
            <button className="new-chat-btn" onClick={handleNewChat}>
              <Plus size={16} />
              New Chat
            </button>

            <div className="sidebar-section">
              <h3 className="sidebar-section-title">Saved Content</h3>
              <ul className="history-list" style={{ maxHeight: '200px', overflowY: 'auto', marginBottom: '1.5rem' }}>
                {saved.length === 0 && <li style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', padding: '0.5rem' }}>No saved items</li>}
                {saved.map(item => (
                  <li 
                    key={item.id} 
                    className="history-item"
                    onClick={() => handleCopy(item.id, item.content, true)}
                    title="Click to copy"
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                      {item.content}
                    </span>
                    <button className="delete-btn" onClick={(e) => handleDeleteSaved(e, item.id)}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>

              <h3 className="sidebar-section-title">Recent Chats</h3>
              <ul className="history-list">
                {chats.length === 0 && <li style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', padding: '0.5rem' }}>No recent chats</li>}
                {chats.map(chat => (
                  <li 
                    key={chat.id} 
                    className={`history-item ${currentChatId === chat.id ? 'active' : ''}`}
                    onClick={() => setCurrentChatId(chat.id)}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '180px' }}>
                      {chat.title}
                    </span>
                    <button className="delete-btn" onClick={(e) => handleDeleteChat(e, chat.id)}>
                      <Trash2 size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sidebar-footer">
              <UserButton afterSignOutUrl="/" />
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{user?.firstName}</span>
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="main-content">
            <div className="chat-container">
              {messages.length === 0 ? (
                <div className="empty-state">
                  <h2>How can I help you today?</h2>
                  <p>Choose an operation and type your request or upload a document to begin.</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`message ${msg.role}`}>
                    <div className="avatar">
                      {msg.role === 'user' ? (
                        user?.imageUrl ? (
                          <img src={user.imageUrl} alt="U" className="avatar-img" />
                        ) : (
                          user?.firstName?.charAt(0) || 'U'
                        )
                      ) : (
                        'AI'
                      )}
                    </div>
                    <div className="message-content">
                      <div>{msg.content}</div>
                      {msg.role === 'ai' && (
                        <div className="actions">
                          <button className="action-btn" onClick={() => handleCopy(msg.id, msg.content)} title="Copy">
                            {copiedId === msg.id ? <Check size={16} /> : <Copy size={16} />}
                          </button>
                          <button className="action-btn" onClick={() => handleSpeak(msg.id, msg.content)} title={speakingId === msg.id ? "Stop" : "Speak"}>
                            {speakingId === msg.id ? <Square size={16} fill="currentColor" /> : <Volume2 size={16} />}
                          </button>
                          <button className="action-btn save-action-btn" onClick={() => handleSave(msg)}>
                            <Bookmark size={14} />
                            Save to Workspace
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              {isLoading && (
                <div className="message ai">
                  <div className="avatar">AI</div>
                  <div className="message-content">
                    <div style={{ fontStyle: 'italic', color: 'var(--text-secondary)' }}>Thinking...</div>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input Area */}
            <div className="input-area">
              <div className="input-wrapper">
                {selectedFile && (
                  <div className="file-preview-card">
                    <Paperclip size={16} />
                    <span className="file-preview-name">{selectedFile.name}</span>
                    <button className="remove-file-btn" onClick={() => setSelectedFile(null)}>
                      <X size={14} />
                    </button>
                  </div>
                )}
                <form onSubmit={handleSubmit} style={{ display: 'flex', width: '100%', gap: '0.75rem', alignItems: 'flex-end' }}>
                  <button 
                    type="button" 
                    className="file-upload-btn" 
                    onClick={() => fileInputRef.current.click()}
                    title="Attach File"
                  >
                    <Paperclip size={20} />
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileChange} 
                    style={{ display: 'none' }}
                    accept="image/*,application/pdf,.txt,.doc,.docx,.xls,.xlsx"
                  />
                  
                  <div style={{ flex: 1 }}>
                    <textarea
                      className="input-field"
                      placeholder="Paste content, ask questions, or upload files..."
                      value={input}
                      onChange={e => {
                        setInput(e.target.value);
                        e.target.style.height = '24px';
                        e.target.style.height = e.target.scrollHeight + 'px';
                      }}
                      onKeyDown={handleKeyDown}
                      rows={1}
                    />
                  </div>
                  <button 
                    type="submit" 
                    className="send-btn"
                    disabled={(!input.trim() && !selectedFile) || isLoading}
                  >
                    <Send size={16} strokeWidth={2.5} />
                  </button>
                </form>
              </div>
              
              <div className="options-row">
                <select 
                  className="option-select" 
                  value={operation} 
                  onChange={e => setOperation(e.target.value)}
                >
                  <option value="summarize">Summarize Content</option>
                  <option value="suggest">Suggest Related Topics</option>
                </select>
              </div>
            </div>
          </main>
        </div>
      )}
    </div>
  );
}

export default App;
