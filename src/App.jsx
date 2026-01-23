import React, { useState, useRef, useEffect } from 'react';

const API_URL = 'http://127.0.0.1:5001';

// Helper function to render markdown-style text
const renderFormattedText = (text, isDark = false) => {
  const lines = text.split('\n');
  const elements = [];
  let inTable = false;
  let tableRows = [];
  
  lines.forEach((line, idx) => {
    if (line.trim().startsWith('|')) {
      inTable = true;
      tableRows.push(line);
    } else {
      if (inTable && tableRows.length > 0) {
        elements.push(renderTable(tableRows, elements.length, isDark));
        tableRows = [];
        inTable = false;
      }
      
      if (line.trim()) {
        elements.push(renderLine(line, idx, isDark));
      } else {
        elements.push(<br key={idx} />);
      }
    }
  });
  
  if (inTable && tableRows.length > 0) {
    elements.push(renderTable(tableRows, elements.length, isDark));
  }
  
  return elements;
};

const renderTable = (rows, key, isDark) => {
  const dataRows = rows.filter(row => !row.match(/^\|[\s-:|]+\|$/));
  
  if (dataRows.length === 0) return null;
  
  const parseRow = (row) => {
    return row.split('|')
      .filter(cell => cell.trim())
      .map(cell => cell.trim());
  };
  
  const headerCells = parseRow(dataRows[0]);
  const bodyRows = dataRows.slice(1).map(parseRow);
  
  return (
    <div key={key} style={{ overflowX: 'auto', margin: '16px 0' }}>
      <table style={{
        width: '100%',
        borderCollapse: 'collapse',
        border: `1px solid ${isDark ? '#4b5563' : '#e5e7eb'}`,
        borderRadius: '8px',
        overflow: 'hidden'
      }}>
        <thead style={{ backgroundColor: isDark ? '#1f2937' : '#f9fafb' }}>
          <tr>
            {headerCells.map((cell, i) => (
              <th key={i} style={{
                padding: '12px',
                textAlign: 'left',
                fontWeight: '600',
                borderBottom: `2px solid ${isDark ? '#4b5563' : '#e5e7eb'}`,
                color: isDark ? '#f3f4f6' : '#374151'
              }}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bodyRows.map((row, i) => (
            <tr key={i} style={{ borderBottom: `1px solid ${isDark ? '#374151' : '#f3f4f6'}` }}>
              {row.map((cell, j) => (
                <td key={j} style={{
                  padding: '12px',
                  color: isDark ? '#d1d5db' : '#6b7280'
                }}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const renderLine = (line, key, isDark) => {
  const trimmed = line.trim();
  const textColor = isDark ? '#e5e7eb' : '#374151';
  const headingColor = isDark ? '#f3f4f6' : '#111827';
  
  if (trimmed.startsWith('•')) {
    return (
      <div key={key} style={{ display: 'flex', marginBottom: '8px', alignItems: 'flex-start', color: textColor }}>
        <span style={{ marginRight: '8px', fontWeight: 'bold', flexShrink: 0 }}>•</span>
        <span style={{ flex: 1 }}>{formatInlineStyles(trimmed.substring(1).trim())}</span>
      </div>
    );
  }
  
  if (/^\d+\./.test(trimmed)) {
    const match = trimmed.match(/^(\d+\.)\s*(.+)$/);
    if (match) {
      return (
        <div key={key} style={{ display: 'flex', marginBottom: '8px', marginLeft: '16px', alignItems: 'flex-start', color: textColor }}>
          <span style={{ marginRight: '8px', fontWeight: '500', flexShrink: 0 }}>{match[1]}</span>
          <span style={{ flex: 1 }}>{formatInlineStyles(match[2])}</span>
        </div>
      );
    }
  }
  
  if (trimmed.startsWith('###')) {
    return <h4 key={key} style={{ fontSize: '16px', fontWeight: '600', margin: '12px 0 8px', color: headingColor }}>{trimmed.substring(3).trim()}</h4>;
  }
  if (trimmed.startsWith('##')) {
    return <h3 key={key} style={{ fontSize: '18px', fontWeight: '600', margin: '16px 0 8px', color: headingColor }}>{trimmed.substring(2).trim()}</h3>;
  }
  if (trimmed.startsWith('#')) {
    return <h2 key={key} style={{ fontSize: '20px', fontWeight: '700', margin: '16px 0 12px', color: headingColor }}>{trimmed.substring(1).trim()}</h2>;
  }
  
  return <p key={key} style={{ marginBottom: '12px', lineHeight: '1.6', color: textColor }}>{formatInlineStyles(trimmed)}</p>;
};

const formatInlineStyles = (text) => {
  const parts = [];
  let lastIndex = 0;
  const boldRegex = /(\*\*|__)(.*?)\1/g;
  let match;
  
  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.substring(lastIndex, match.index));
    }
    parts.push(<strong key={match.index}>{match[2]}</strong>);
    lastIndex = match.index + match[0].length;
  }
  
  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }
  
  return parts.length > 0 ? parts : text;
};

function App() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [uploadedDocs, setUploadedDocs] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(`session-${Date.now()}`);
  const [connectionStatus, setConnectionStatus] = useState('checking');
  const [selectedModel, setSelectedModel] = useState('deepseek-v3');
  const [availableModels, setAvailableModels] = useState([]);
  const [systemStats, setSystemStats] = useState(null);
  const [showSourcesPanel, setShowSourcesPanel] = useState(false);
  const [currentSources, setCurrentSources] = useState([]);
  const [useQueryExpansion, setUseQueryExpansion] = useState(true);
  const [typingMessages, setTypingMessages] = useState({}); // Track typing state for each message
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, typingMessages]);

  useEffect(() => {
    initializeApp();
  }, []);

  const initializeApp = async () => {
    await checkConnection();
    await fetchAvailableModels();
    await fetchSystemStats();
    await fetchSources();
    await loadSessions();
    
    // Load or create current session
    await loadSession(currentSessionId);
  };

  const checkConnection = async () => {
    try {
      const response = await fetch(`${API_URL}/api/health`);
      const data = await response.json();
      
      if (data.status === 'healthy') {
        setConnectionStatus('connected');
        console.log('✅ Connected to backend:', data);
      } else {
        setConnectionStatus('error');
      }
    } catch (error) {
      console.error('❌ Backend connection failed:', error);
      setConnectionStatus('disconnected');
    }
  };

  const fetchAvailableModels = async () => {
    try {
      const response = await fetch(`${API_URL}/api/models`);
      const data = await response.json();
      
      if (data.available_models) {
        setAvailableModels(data.available_models);
        if (data.current_model) {
          setSelectedModel(data.current_model);
        }
      }
    } catch (error) {
      console.error('Error fetching models:', error);
      setAvailableModels([
        { key: 'deepseek-v3', name: 'DeepSeek-V3', type: 'deepseek', is_current: true },
        { key: 'gpt-oss-20b', name: 'GPT-OSS-20B', type: 'openai', is_current: false }
      ]);
    }
  };

  const fetchSystemStats = async () => {
    try {
      const response = await fetch(`${API_URL}/api/stats`);
      const data = await response.json();
      setSystemStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchSources = async () => {
    try {
      const response = await fetch(`${API_URL}/api/sources`);
      const data = await response.json();
      
      if (data.sources && data.sources.length > 0) {
        setUploadedDocs(data.sources);
      }
    } catch (error) {
      console.error('Error fetching sources:', error);
    }
  };

  const loadSessions = async () => {
    try {
      const response = await fetch(`${API_URL}/api/sessions`);
      const data = await response.json();
      
      if (data.sessions) {
        setSessions(data.sessions);
      }
    } catch (error) {
      console.error('Error loading sessions:', error);
    }
  };

  const loadSession = async (sessionId) => {
    try {
      const response = await fetch(`${API_URL}/api/session/${sessionId}`);
      const data = await response.json();
      
      if (data.messages) {
        const uiMessages = data.messages.map(msg => ({
          id: msg.id,
          text: msg.content,
          isUser: msg.role === 'user',
          sources: msg.sources || [],
          timestamp: msg.timestamp,
          isTypingComplete: true // All loaded messages are complete
        }));
        
        setMessages(uiMessages);
        setCurrentSessionId(sessionId);
        // Clear any typing states when loading session
        setTypingMessages({});
      }
    } catch (error) {
      console.error('Error loading session:', error);
      if (messages.length === 0) {
        setMessages([
          { 
            id: 1, 
            text: "Welcome to the Wetland Conservation and Policy Advisory Assistant (WCPA)! 🌿 I'm here to support evidence-based decision-making for wetland conservation, restoration, and governance. I can help you with policy analysis, conservation strategies, ecosystem services, and IWMI research insights. Upload your documents and ask me anything!",
            isUser: false,
            isTypingComplete: true
          }
        ]);
      }
    }
  };

  // Function to simulate typing effect
  const typeMessage = (messageId, fullText, speed = 20) => {
    return new Promise((resolve) => {
      let currentText = '';
      let index = 0;
      
      const typeCharacter = () => {
        if (index < fullText.length) {
          currentText += fullText.charAt(index);
          setTypingMessages(prev => ({
            ...prev,
            [messageId]: currentText
          }));
          index++;
          setTimeout(typeCharacter, speed);
        } else {
          // Mark message as complete when typing is done
          setMessages(prev => prev.map(msg => 
            msg.id === messageId ? { ...msg, isTypingComplete: true } : msg
          ));
          resolve();
        }
      };
      
      typeCharacter();
    });
  };

  const switchModel = async (modelKey) => {
    try {
      const response = await fetch(`${API_URL}/api/switch-model`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelKey,
          previous_model: selectedModel
        })
      });

      const data = await response.json();
      
      if (response.ok) {
        setSelectedModel(modelKey);
        await fetchAvailableModels();
        await fetchSystemStats();
        
        const systemMessage = {
          id: Date.now(),
          text: `✅ Switched to ${data.model_info.name} model`,
          isUser: false,
          isTypingComplete: true
        };
        setMessages(prev => [...prev, systemMessage]);
      }
    } catch (error) {
      console.error('Error switching model:', error);
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMessage = {
      id: Date.now(),
      text: inputText,
      isUser: true,
      isTypingComplete: true
    };

    setMessages(prev => [...prev, userMessage]);
    const currentInput = inputText;
    setInputText('');
    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: currentInput,
          session_id: currentSessionId,
          use_query_expansion: useQueryExpansion
        })
      });

      const data = await response.json();

      if (response.ok) {
        const aiMessageId = Date.now() + 1;
        const aiMessage = {
          id: aiMessageId,
          text: data.response,
          isUser: false,
          sources: data.sources || [],
          retrievalStats: data.retrieval_stats,
          isTypingComplete: false // Start with typing incomplete
        };

        // Add the message immediately but mark it as typing
        setMessages(prev => [...prev, aiMessage]);
        
        // Start typing animation
        await typeMessage(aiMessageId, data.response, 15); // 15ms per character
        
        // Update the message to mark as complete (handled in typeMessage)
        await loadSessions();
      } else {
        const errorMessage = {
          id: Date.now() + 1,
          text: `Error: ${data.error || 'Failed to get response'}`,
          isUser: false,
          isTypingComplete: true
        };
        setMessages(prev => [...prev, errorMessage]);
      }
    } catch (error) {
      console.error('Error sending message:', error);
      const errorMessage = {
        id: Date.now() + 1,
        text: `❌ ${error.message}`,
        isUser: false,
        isTypingComplete: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = async () => {
    try {
      await fetch(`${API_URL}/api/clear-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: currentSessionId })
      });
      
      const newSessionId = `wcpa-session-${Date.now()}`;
      setCurrentSessionId(newSessionId);
      setMessages([
        { 
          id: 1, 
          text: "Welcome to the Wetland Conservation and Policy Advisory Assistant (WCPA)! 🌿 I'm here to support evidence-based decision-making for wetland conservation, restoration, and governance. I can help you with policy analysis, conservation strategies, ecosystem services, and IWMI research insights. Upload your documents and ask me anything!",
          isUser: false,
          isTypingComplete: true
        }
      ]);
      setTypingMessages({}); // Clear typing states
      
      await loadSessions();
    } catch (error) {
      console.error('Error clearing history:', error);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    try {
      const response = await fetch(`${API_URL}/api/session/${sessionId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        await loadSessions();
        if (sessionId === currentSessionId) {
          handleNewChat();
        }
      }
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getModelIcon = (modelKey) => {
    const model = availableModels.find(m => m.key === modelKey);
    if (model) {
      if (model.key === 'deepseek-v3') return '🧠';
      if (model.key === 'gpt-oss-20b') return '🔬';
      return model.type === 'deepseek' ? '🧠' : '🔬';
    }
    return '🌿';
  };

  const getCurrentModelName = () => {
    const model = availableModels.find(m => m.key === selectedModel);
    return model ? model.name : 'WCPA Assistant';
  };

  const showSources = (sources) => {
    setCurrentSources(sources);
    setShowSourcesPanel(true);
  };

  // Wetland Conservation color theme
  const conservationColors = {
    primary: '#1a759f',
    secondary: '#168aad',
    accent: '#52b788',
    deepBlue: '#184e77',
    wetlandGreen: '#40916c',
    earthBrown: '#a68a64',
    lightBg: '#f0f9ff',
    darkBg: '#0a2342',
  };

  // Fixed Send Icon component
  const SendIcon = ({ disabled, isDark }) => {
    const fillColor = disabled 
      ? (isDark ? '#9ca3af' : '#6b7280') 
      : '#ffffff';
    
    return (
      <svg 
        width="24" 
        height="24" 
        viewBox="0 0 24 24" 
        fill={fillColor} 
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
      </svg>
    );
  };

  // Helper to get display text for a message (handles typing)
  const getMessageDisplayText = (message) => {
    if (message.isUser || message.isTypingComplete) {
      return message.text;
    }
    // For AI messages that are still typing
    return typingMessages[message.id] || '...';
  };

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      width: '100vw',
      overflow: 'hidden',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      backgroundColor: darkMode ? conservationColors.darkBg : conservationColors.lightBg,
      color: darkMode ? '#f9fafb' : '#111827'
    }}>
      {/* Connection Status Banner */}
      {connectionStatus !== 'connected' && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          padding: '8px',
          backgroundColor: connectionStatus === 'checking' ? '#fbbf24' : '#ef4444',
          color: '#ffffff',
          textAlign: 'center',
          fontSize: '14px',
          fontWeight: '500',
          zIndex: 1000
        }}>
          {connectionStatus === 'checking' ? '🔄 Connecting to WCPA backend...' : `❌ Backend disconnected. Make sure Flask is running on ${API_URL}`}
        </div>
      )}

      {/* Sources Panel */}
      {showSourcesPanel && (
        <div style={{
          position: 'fixed',
          right: 0,
          top: connectionStatus !== 'connected' ? '32px' : '0',
          bottom: 0,
          width: '400px',
          backgroundColor: darkMode ? '#111827' : '#ffffff',
          borderLeft: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
          zIndex: 999,
          display: 'flex',
          flexDirection: 'column'
        }}>
          <div style={{
            padding: '16px',
            borderBottom: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '600' }}>📚 Conservation Sources</h3>
            <button
              onClick={() => setShowSourcesPanel(false)}
              style={{
                background: 'none',
                border: 'none',
                color: darkMode ? '#9ca3af' : '#6b7280',
                cursor: 'pointer',
                fontSize: '20px'
              }}
            >
              ×
            </button>
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
            {currentSources.map((source, idx) => (
              <div key={idx} style={{
                marginBottom: '16px',
                padding: '12px',
                backgroundColor: darkMode ? '#1f2937' : '#f9fafb',
                borderRadius: '8px',
                border: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: '600', fontSize: '14px', color: darkMode ? '#f3f4f6' : '#111827' }}>
                    #{source.rank} {source.filename}
                  </span>
                  <span style={{
                    padding: '2px 8px',
                    backgroundColor: darkMode ? '#374151' : '#e5e7eb',
                    borderRadius: '4px',
                    fontSize: '12px',
                    color: darkMode ? '#d1d5db' : '#6b7280'
                  }}>
                    Page {source.page} | Score: {source.relevance_score?.toFixed(3) || 'N/A'}
                  </span>
                </div>
                <div style={{
                  fontSize: '13px',
                  color: darkMode ? '#d1d5db' : '#4b5563',
                  lineHeight: '1.5',
                  fontStyle: 'italic'
                }}>
                  "{source.content}..."
                </div>
                <div style={{
                  marginTop: '8px',
                  fontSize: '11px',
                  color: darkMode ? '#9ca3af' : '#6b7280',
                  textTransform: 'uppercase'
                }}>
                  Type: {source.type}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div style={{
        width: sidebarOpen ? '320px' : '0',
        minWidth: sidebarOpen ? '320px' : '0',
        backgroundColor: darkMode ? '#111827' : '#ffffff',
        borderRight: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
        display: 'flex',
        flexDirection: 'column',
        transition: 'all 0.3s ease',
        overflow: 'hidden',
        marginTop: connectionStatus !== 'connected' ? '32px' : '0'
      }}>
        {sidebarOpen && (
          <>
            <div style={{ padding: '16px', borderBottom: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}` }}>
              <button onClick={handleNewChat} style={{
                width: '100%',
                padding: '12px',
                backgroundColor: conservationColors.primary,
                border: 'none',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: '500',
                color: '#ffffff',
                transition: 'background-color 0.2s'
              }}>
                <span style={{ fontSize: '20px' }}>🌿</span>
                New Conservation 
              </button>
            </div>

            {/* Chat Sessions */}
            <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
              <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textTransform: 'uppercase' }}>
                💬 Recent chat ({sessions.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {sessions.map((session) => (
                  <div
                    key={session.session_id}
                    onClick={() => loadSession(session.session_id)}
                    style={{
                      padding: '12px',
                      backgroundColor: session.session_id === currentSessionId 
                        ? (darkMode ? '#374151' : '#e5e7eb')
                        : 'transparent',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: `1px solid ${session.session_id === currentSessionId 
                        ? conservationColors.primary 
                        : 'transparent'}`,
                      transition: 'all 0.2s',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontWeight: '600',
                        fontSize: '14px',
                        color: darkMode ? '#f3f4f6' : '#111827',
                        marginBottom: '4px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        🔬 {session.title}
                      </div>
                      <div style={{
                        fontSize: '11px',
                        color: darkMode ? '#9ca3af' : '#6b7280',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <span>{new Date(session.updated_at).toLocaleDateString()}</span>
                        <span>•</span>
                        <span>{session.message_count} messages</span>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSession(session.session_id);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: darkMode ? '#9ca3af' : '#6b7280',
                        cursor: 'pointer',
                        padding: '4px',
                        borderRadius: '4px'
                      }}
                    >
                      🗑️
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Model Selection */}
            <div style={{ padding: '16px', borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}` }}>
              <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textTransform: 'uppercase' }}>
                🤖 AI Models
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {/* DeepSeek-V3 Model */}
                <button
                  onClick={() => switchModel('deepseek-v3')}
                  style={{
                    padding: '12px',
                    backgroundColor: selectedModel === 'deepseek-v3'
                      ? conservationColors.primary
                      : (darkMode ? '#1f2937' : '#f9fafb'),
                    border: `1px solid ${selectedModel === 'deepseek-v3' 
                      ? conservationColors.primary 
                      : (darkMode ? '#374151' : '#e5e7eb')}`,
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <span style={{ fontSize: '20px' }}>🧠</span>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ 
                      fontWeight: '600', 
                      fontSize: '14px',
                      color: selectedModel === 'deepseek-v3' ? '#ffffff' : (darkMode ? '#f9fafb' : '#111827')
                    }}>
                      DeepSeek-V3
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: selectedModel === 'deepseek-v3' ? '#dbeafe' : (darkMode ? '#9ca3af' : '#6b7280')
                    }}>
                      Advanced analysis
                    </div>
                  </div>
                </button>

                {/* GPT-OSS-20B Model */}
                <button
                  onClick={() => switchModel('gpt-oss-20b')}
                  style={{
                    padding: '12px',
                    backgroundColor: selectedModel === 'gpt-oss-20b'
                      ? conservationColors.deepBlue
                      : (darkMode ? '#1f2937' : '#f9fafb'),
                    border: `1px solid ${selectedModel === 'gpt-oss-20b' 
                      ? conservationColors.deepBlue 
                      : (darkMode ? '#374151' : '#e5e7eb')}`,
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  <span style={{ fontSize: '20px' }}>🔬</span>
                  <div style={{ flex: 1, textAlign: 'left' }}>
                    <div style={{ 
                      fontWeight: '600', 
                      fontSize: '14px',
                      color: selectedModel === 'gpt-oss-20b' ? '#ffffff' : (darkMode ? '#f9fafb' : '#111827')
                    }}>
                      GPT-OSS-20B
                    </div>
                    <div style={{
                      fontSize: '12px',
                      color: selectedModel === 'gpt-oss-20b' ? '#dbeafe' : (darkMode ? '#9ca3af' : '#6b7280')
                    }}>
                      Advance analysis
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Query Settings */}
            <div style={{ padding: '16px', borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}` }}>
              <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textTransform: 'uppercase' }}>
                ⚙️ Conservation Settings
              </div>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px',
                backgroundColor: darkMode ? '#1f2937' : '#f9fafb',
                borderRadius: '6px'
              }}>
                <span style={{ fontSize: '14px', color: darkMode ? '#f3f4f6' : '#111827' }}>
                  Query Expansion
                </span>
                <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px' }}>
                  <input
                    type="checkbox"
                    checked={useQueryExpansion}
                    onChange={(e) => setUseQueryExpansion(e.target.checked)}
                    style={{ opacity: 0, width: 0, height: 0 }}
                  />
                  <span style={{
                    position: 'absolute',
                    cursor: 'pointer',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: useQueryExpansion ? conservationColors.primary : '#9ca3af',
                    transition: '.4s',
                    borderRadius: '24px'
                  }}>
                    <span style={{
                      position: 'absolute',
                      content: '""',
                      height: '16px',
                      width: '16px',
                      left: useQueryExpansion ? '24px' : '4px',
                      bottom: '4px',
                      backgroundColor: 'white',
                      transition: '.4s',
                      borderRadius: '50%'
                    }} />
                  </span>
                </label>
              </div>
              <div style={{ fontSize: '12px', color: darkMode ? '#9ca3af' : '#6b7280', marginTop: '8px' }}>
                Expands conservation terminology for better policy analysis
              </div>
            </div>

            {/* Documents Section */}
            {uploadedDocs.length > 0 && (
              <div style={{ padding: '16px', borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}` }}>
                <div style={{ fontSize: '12px', fontWeight: '600', marginBottom: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textTransform: 'uppercase' }}>
                  📄 Conservation Documents ({uploadedDocs.length})
                </div>
                <div style={{ maxHeight: '150px', overflowY: 'auto' }}>
                  {uploadedDocs.slice(0, 8).map((doc, idx) => (
                    <div key={idx} style={{
                      padding: '8px',
                      marginBottom: '4px',
                      fontSize: '13px',
                      backgroundColor: darkMode ? '#1f2937' : '#f9fafb',
                      borderRadius: '6px',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}>
                      📄 {doc}
                    </div>
                  ))}
                  {uploadedDocs.length > 8 && (
                    <div style={{ padding: '8px', fontSize: '12px', color: darkMode ? '#9ca3af' : '#6b7280', textAlign: 'center' }}>
                      +{uploadedDocs.length - 8} more documents
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* System Info */}
            <div style={{
              padding: '16px',
              borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
              fontSize: '12px',
              color: darkMode ? '#9ca3af' : '#6b7280'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <div style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: connectionStatus === 'connected' ? conservationColors.primary : '#ef4444'
                }} />
                <span>WCPA DB: {connectionStatus === 'connected' ? 'Connected' : 'Disconnected'}</span>
              </div>
              {systemStats && (
                <>
                  <div>Documents indexed: {systemStats.index?.total_chunks || 0}</div>
                  <div>Search mode: Hybrid retrieval</div>
                  <div>Policy sessions: {systemStats.sessions?.total || 0}</div>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Main Content */}
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        minWidth: 0,
        marginTop: connectionStatus !== 'connected' ? '32px' : '0',
        paddingBottom: '96px' /* Add padding for fixed input area */
      }}>
        {/* Header */}
        {/* Header */}
<header style={{
  height: '64px',
  minHeight: '64px',
  borderBottom: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '0 24px',
  backgroundColor: darkMode ? '#111827' : '#ffffff',
  background: darkMode 
    ? `linear-gradient(135deg, ${conservationColors.darkBg} 0%, #111827 100%)`
    : `linear-gradient(135deg, ${conservationColors.wetlandGreen} 0%, ${conservationColors.primary} 100%)`,
  color: '#ffffff'
}}>
  <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
    <button
      onClick={() => setSidebarOpen(!sidebarOpen)}
      style={{
        padding: '8px',
        backgroundColor: 'rgba(255,255,255,0.1)',
        border: 'none',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '6px',
        color: '#ffffff'
      }}
    >
      <svg style={{ width: '24px', height: '24px' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
      <span style={{ fontSize: '28px' }}>🌿</span>
      <div>
        <h1 style={{ fontSize: '20px', fontWeight: '700', margin: 0 }}>
          WCPA Assistant  
        </h1>
        <div style={{ 
          fontSize: '12px', 
          color: 'rgba(255,255,255,0.8)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          <span>Model: Wetland Conservation AI</span>
          <span>•</span>
          <span>🌍 Powered by IWMI Research</span>
        </div>
      </div>
    </div>
  </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              onClick={() => setShowSourcesPanel(!showSourcesPanel)}
              style={{
                padding: '8px 16px',
                backgroundColor: 'rgba(255,255,255,0.1)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#ffffff'
              }}
            >
              📚 Conservation Sources
            </button>
            <button
              onClick={() => setDarkMode(!darkMode)}
              style={{
                padding: '8px',
                backgroundColor: 'rgba(255,255,255,0.1)',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '6px',
                color: '#ffffff'
              }}
            >
              <svg style={{ width: '24px', height: '24px' }} fill="currentColor" viewBox="0 0 20 20">
                {darkMode ? (
                  <path d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" />
                ) : (
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                )}
              </svg>
            </button>
          </div>
        </header>

        {/* Messages Area */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          backgroundImage: darkMode 
            ? 'none' 
            : 'radial-gradient(circle at 10% 20%, rgba(64, 145, 108, 0.05) 0%, transparent 20%), radial-gradient(circle at 90% 80%, rgba(26, 117, 159, 0.05) 0%, transparent 20%)'
        }}>
          {messages.map((message) => {
            const displayText = getMessageDisplayText(message);
            const isTyping = !message.isUser && !message.isTypingComplete;
            
            return (
              <div
                key={message.id}
                style={{
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                  justifyContent: message.isUser ? 'flex-end' : 'flex-start'
                }}
              >
                {!message.isUser && (
                  <div style={{
                    width: '36px',
                    height: '36px',
                    minWidth: '36px',
                    borderRadius: '50%',
                    backgroundColor: selectedModel === 'deepseek-v3' ? conservationColors.primary : conservationColors.deepBlue,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontWeight: '600',
                    fontSize: '14px',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }}>
                    {getModelIcon(selectedModel)}
                  </div>
                )}
                
                <div style={{ maxWidth: '70%', minWidth: '200px' }}>
                  <div style={{
                    padding: '12px 16px',
                    borderRadius: '12px',
                    backgroundColor: message.isUser 
                      ? conservationColors.deepBlue
                      : (darkMode ? '#374151' : '#ffffff'),
                    color: message.isUser ? '#ffffff' : (darkMode ? '#e5e7eb' : '#111827'),
                    boxShadow: darkMode ? 'none' : '0 2px 8px rgba(0,0,0,0.08)',
                    border: message.isUser ? 'none' : `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
                    fontSize: '14px',
                    lineHeight: '1.6',
                    position: 'relative'
                  }}>
                    {message.isUser ? displayText : renderFormattedText(displayText, darkMode)}
                    
                    {/* Typing cursor for incomplete AI messages */}
                    {isTyping && (
                      <span style={{
                        display: 'inline-block',
                        width: '8px',
                        height: '18px',
                        backgroundColor: conservationColors.primary,
                        marginLeft: '4px',
                        animation: 'blink 1s infinite',
                        verticalAlign: 'middle'
                      }} />
                    )}
                  </div>
                  
                  {/* Show sources only when typing is complete */}
                  {!message.isUser && message.isTypingComplete && message.sources && message.sources.length > 0 && (
                    <div style={{
                      marginTop: '8px',
                      padding: '12px',
                      borderRadius: '8px',
                      backgroundColor: darkMode ? '#1f2937' : '#f9fafb',
                      fontSize: '12px',
                      border: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`
                    }}>
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        marginBottom: '8px' 
                      }}>
                        <div style={{ fontWeight: '600', color: darkMode ? '#9ca3af' : '#6b7280' }}>
                          📚 Conservation Sources ({message.sources.length})
                        </div>
                        <button
                          onClick={() => showSources(message.sources)}
                          style={{
                            padding: '4px 8px',
                            backgroundColor: 'transparent',
                            border: `1px solid ${darkMode ? '#4b5563' : '#d1d5db'}`,
                            borderRadius: '4px',
                            fontSize: '11px',
                            color: darkMode ? '#9ca3af' : '#6b7280',
                            cursor: 'pointer'
                          }}
                        >
                          View Policy Details
                        </button>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {message.sources.slice(0, 4).map((source, idx) => (
                          <div key={idx} style={{
                            padding: '4px 8px',
                            backgroundColor: darkMode ? '#374151' : '#e5e7eb',
                            borderRadius: '4px',
                            fontSize: '11px',
                            color: darkMode ? '#d1d5db' : '#4b5563'
                          }}>
                            {source.filename} (p{source.page})
                          </div>
                        ))}
                        {message.sources.length > 4 && (
                          <div style={{
                            padding: '4px 8px',
                            backgroundColor: darkMode ? '#374151' : '#e5e7eb',
                            borderRadius: '4px',
                            fontSize: '11px',
                            color: darkMode ? '#9ca3af' : '#6b7280',
                            fontStyle: 'italic'
                          }}>
                            +{message.sources.length - 4} more
                          </div>
                        )}
                      </div>
                      {message.retrievalStats && (
                        <div style={{ 
                          marginTop: '8px', 
                          paddingTop: '8px', 
                          borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
                          fontSize: '11px',
                          color: darkMode ? '#9ca3af' : '#6b7280'
                        }}>
                          Policy search: {message.retrievalStats.retrieved_chunks} chunks → {message.retrievalStats.reranked_chunks} reranked → {message.retrievalStats.final_chunks} used
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {message.isUser && (
                  <div style={{
                    width: '36px',
                    height: '36px',
                    minWidth: '36px',
                    borderRadius: '50%',
                    backgroundColor: conservationColors.deepBlue,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: '600',
                    fontSize: '14px',
                    color: '#ffffff',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
                  }}>
                    👤
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
              <div style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                backgroundColor: selectedModel === 'deepseek-v3' ? conservationColors.primary : conservationColors.deepBlue,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: '600',
                fontSize: '14px'
              }}>
                {getModelIcon(selectedModel)}
              </div>
              <div style={{
                padding: '12px 16px',
                borderRadius: '12px',
                backgroundColor: darkMode ? '#374151' : '#ffffff',
                border: darkMode ? 'none' : '1px solid #e5e7eb',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                boxShadow: darkMode ? 'none' : '0 2px 8px rgba(0,0,0,0.08)'
              }}>
                <span style={{ 
                  animation: 'bounce 1.4s infinite', 
                  animationDelay: '0s',
                  color: conservationColors.primary
                }}>●</span>
                <span style={{ 
                  animation: 'bounce 1.4s infinite', 
                  animationDelay: '0.2s',
                  color: conservationColors.secondary
                }}>●</span>
                <span style={{ 
                  animation: 'bounce 1.4s infinite', 
                  animationDelay: '0.4s',
                  color: conservationColors.wetlandGreen
                }}>●</span>
                <span style={{ 
                  marginLeft: '8px',
                  fontSize: '13px',
                  color: darkMode ? '#9ca3af' : '#6b7280'
                }}>
                  {selectedModel === 'deepseek-v3' 
                    ? 'DeepSeek analyzing conservation policies...' 
                    : ' wetland research...'}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Footer with IWMI Branding */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: sidebarOpen ? '320px' : '0',
        right: showSourcesPanel ? '400px' : '0',
        padding: '8px 24px',
        background: darkMode 
          ? 'linear-gradient(to bottom, #0a234200 0%, #0a2342 100%)'
          : 'linear-gradient(to bottom, #ffffff00 0%, #f0f9ff 100%)',
        borderTop: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
        transition: 'all 0.3s ease',
        zIndex: 99,
        backdropFilter: 'blur(8px)'
      }}>
        <div style={{
          maxWidth: '1200px',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '4px'
        }}>
          <div style={{
            fontSize: '12px',
            color: darkMode ? '#9ca3af' : '#6b7280',
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            justifyContent: 'center'
          }}>
            
            <span>•</span>
            <span>🌱 WCPA Assistant - Wetland Conservation and Policy Advisory Assistant</span>
          </div>
          <div style={{
            fontSize: '11px',
            color: darkMode ? '#6b7280' : '#9ca3af',
            textAlign: 'center'
          }}>
            Evidence-Based Decisions for a Sustainable Future | Developed by{' '}
            <a 
              href="https://www.iwmi.cgiar.org" 
              target="_blank" 
              rel="noopener noreferrer"
              style={{
                color: conservationColors.primary,
                textDecoration: 'none',
                fontWeight: '500'
              }}
              onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
              onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
            >
              International Water Management Institute (IWMI)
            </a>
          </div>
        </div>
      </div>

      {/* Input Area */}
      <div style={{
        position: 'fixed',
        bottom: '48px',
        left: sidebarOpen ? '320px' : '0',
        right: showSourcesPanel ? '400px' : '0',
        padding: '16px 24px 24px',
        background: darkMode 
          ? 'linear-gradient(to top, #0a2342 0%, #0a234200 100%)'
          : 'linear-gradient(to top, #ffffff 0%, #ffffff00 100%)',
        backdropFilter: 'blur(8px)',
        transition: 'all 0.3s ease',
        zIndex: 100
      }}>
        <div style={{
          maxWidth: '800px',
          margin: '0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          backgroundColor: darkMode ? '#1f2937' : '#ffffff',
          borderRadius: '9999px',
          padding: '12px 16px',
          border: `1px solid ${darkMode ? '#374151' : '#e5e7eb'}`,
          boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
          transition: 'all 0.2s'
        }}>
          {/* Left Icons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button style={{
              padding: '8px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: 'transparent',
              color: darkMode ? '#9ca3af' : '#6b7280',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = darkMode ? '#374151' : '#f3f4f6'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
            title="Upload file"
            >
              📎
            </button>

          </div>

          {/* Input Field */}
          <input
            type="text"
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              backgroundColor: 'transparent',
              color: darkMode ? '#f9fafb' : '#111827',
              fontSize: '14px',
              fontFamily: 'inherit',
              padding: '8px 0'
            }}
            placeholder="Start typing to talk with RAG Agent"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading || connectionStatus !== 'connected'}
          />

          {/* Send Button */}
          <button
            onClick={handleSendMessage}
            disabled={!inputText.trim() || isLoading || connectionStatus !== 'connected'}
            style={{
              width: '55px',
              height: '50px',
              borderRadius: '70%',
              border: 'none',
              backgroundColor: inputText.trim() && !isLoading && connectionStatus === 'connected' 
                ? conservationColors.primary
                : (darkMode ? '#374151' : '#e5e7eb'),
              color: inputText.trim() && !isLoading && connectionStatus === 'connected' 
                ? '#ffffff' 
                : (darkMode ? '#6b7280' : '#9ca3af'),
              cursor: inputText.trim() && !isLoading && connectionStatus === 'connected' 
                ? 'pointer' 
                : 'not-allowed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
              boxShadow: inputText.trim() && !isLoading && connectionStatus === 'connected'
                ? `0 4px 12px ${conservationColors.primary}40`
                : 'none',
              transform: 'scale(1)'
            }}
            onMouseEnter={(e) => {
              if (inputText.trim() && !isLoading && connectionStatus === 'connected') {
                e.currentTarget.style.transform = 'scale(1.05)';
                e.currentTarget.style.backgroundColor = conservationColors.secondary;
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
              if (inputText.trim() && !isLoading && connectionStatus === 'connected') {
                e.currentTarget.style.backgroundColor = conservationColors.primary;
              }
            }}
          >
            <SendIcon 
              disabled={!inputText.trim() || isLoading || connectionStatus !== 'connected'} 
              isDark={darkMode}
            />
          </button>
        </div>
        
        {/* Helper Text */}
        <div style={{
          textAlign: 'center',
          fontSize: '12px',
          color: darkMode ? '#9ca3af' : '#6b7280',
          marginTop: '12px'
        }}>
          Press Enter to send • Shift+Enter for new line
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 60%, 100% { transform: translateY(0); }
          30% { transform: translateY(-10px); }
        }
        
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
        
        /* Ensure SVG icons are visible */
        svg {
          display: block;
        }
      `}</style>
    </div>
  );
}

export default App;