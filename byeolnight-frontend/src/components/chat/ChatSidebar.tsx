import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthContext } from '../../contexts/AuthContext';
import axios from '../../lib/axios';
import { AdminChatControls, AdminChatModal } from '../admin';
import { UserIconDisplay } from '../user';
import EmojiPicker from './EmojiPicker';
import chatConnector from './ChatConnector';

import type { BanStatus } from './chatTypes';
import { useChatConnection } from './useChatConnection';

export default function ChatSidebar() {
  const { t } = useTranslation();
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [mobileOpen, setMobileOpen] = useState(false);
  const visible = desktop || mobileOpen;
  const [hasOpened, setHasOpened] = useState(visible);

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const update = () => setDesktop(query.matches);
    query.addEventListener('change', update);
    update();
    return () => query.removeEventListener('change', update);
  }, []);

  // 모바일은 첫 열기까지 연결을 미루고, 이후에는 접어도 대화와 입력 내용을 보존한다.
  useEffect(() => {
    if (visible) setHasOpened(true);
  }, [visible]);

  return (
    <section aria-label={t('home.chat.realtime_chat')}>
      <button
        type="button"
        aria-expanded={mobileOpen}
        aria-controls="home-chat-panel"
        onClick={() => setMobileOpen(open => !open)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#11192b] px-4 py-2.5 text-sm font-semibold text-slate-100 focus-visible:ring-2 focus-visible:ring-violet-300 lg:hidden"
      >
        {mobileOpen ? t('home.redesign.closeChat') : t('home.redesign.openChat')}
        <span aria-hidden="true" className={`mr-1 size-2 border-b-2 border-r-2 border-violet-300 ${mobileOpen ? 'rotate-[225deg]' : 'rotate-45'}`} />
      </button>
      <div id="home-chat-panel" hidden={!visible} className="pt-2 lg:pt-0">
        {(visible || hasOpened) && <ChatRoom visible={visible} />}
      </div>
    </section>
  );
}

function ChatRoom({ visible }: { visible: boolean }) {
  const { user } = useContext(AuthContext);
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [hasMoreHistory, setHasMoreHistory] = useState(true);
  const [oldestMessageId, setOldestMessageId] = useState<string | null>(null);
  const [bannedUsers, setBannedUsers] = useState<Set<string>>(new Set());
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);
  const [banStatus, setBanStatus] = useState<BanStatus | null>(null);
  const [remainingTime, setRemainingTime] = useState<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const statusIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const {
    messages,
    setMessages,
    connectionError,
    connecting,
    connected,
    retryConnection: handleRetryConnection,
  } = useChatConnection({
    nickname: user?.nickname,
    connectionFailedMessage: t('home.chat.connection_failed'),
    bannedMessage: t('home.chat.banned'),
    onBanStatus: (status) => {
      setBanStatus(status);
      if (!status) setRemainingTime(0);
    },
    onErrorMessage: setError,
  });

  // WebSocket 연결 및 콜백 설정
  const loadInitialMessages = useCallback(async () => {
    try {
      const res = await axios.get('/public/chat', {
        params: { roomId: 'public', limit: 20 },
      });
      
      const history = res.data?.data || res.data || [];
      
      if (Array.isArray(history) && history.length > 0) {
        const messagesWithBlindStatus = history.map(msg => ({
          ...msg,
          isBlinded: msg.isBlinded || false
        }));
        setMessages(messagesWithBlindStatus);
        setOldestMessageId(messagesWithBlindStatus[0]?.id || null);
        setHasMoreHistory(history.length === 20);
      } else {
        setMessages([]);
        setHasMoreHistory(false);
      }
    } catch {
      setMessages([]);
      setHasMoreHistory(false);
    }
  }, [setMessages]);
  
  const loadMoreHistory = async () => {
    if (loadingHistory || !hasMoreHistory || !oldestMessageId) return;
    
    setLoadingHistory(true);
    try {
      const res = await axios.get('/public/chat/history', {
        params: { 
          roomId: 'public', 
          beforeId: oldestMessageId,
          limit: 20 
        },
      });
      
      const history = res.data?.data || res.data || [];
      
      if (Array.isArray(history) && history.length > 0) {
        const messagesWithBlindStatus = history.map(msg => ({
          ...msg,
          isBlinded: msg.isBlinded || false
        }));
        
        setMessages(prev => [...messagesWithBlindStatus, ...prev]);
        setOldestMessageId(messagesWithBlindStatus[0]?.id || null);
        setHasMoreHistory(history.length === 20);
      } else {
        setHasMoreHistory(false);
      }
    } catch {
      setHasMoreHistory(false);
    } finally {
      setLoadingHistory(false);
    }
  };

  const checkBanStatus = useCallback(async () => {
    if (!user) {
      setBanStatus(null);
      return;
    }
    
    try {
      const response = await axios.get('/member/chat/ban-status');
      const banData = response.data?.data || response.data;
      
      if (banData && banData.banned === true) {
        const newBanStatus: BanStatus = {
          banned: true,
          reason: banData.reason || '관리자에 의한 제재',
          duration: banData.remainingMinutes || 0,
          bannedUntil: banData.bannedUntil
        };
        setBanStatus(newBanStatus);
        setError(t('home.chat.banned_status'));
      } else {
        setBanStatus(null);
        setError('');
      }
    } catch {
      setBanStatus(null);
    }
  }, [t, user]);

  const sendMessage = async () => {

    
    if (!input.trim()) return;
    
    if (!user || !user.nickname) {
      setError('로그인이 필요합니다.');
      return;
    }

    if (banStatus?.banned || bannedUsers.has(user.nickname)) {
      const reason = banStatus?.reason || t('home.chat.banned_status');
      setError(reason + ' ' + t('home.chat.contact_admin'));
      return;
    }

    try {
      console.log('채팅 메시지 전송 시도:', {
        roomId: 'public',
        sender: user.nickname,
        message: input,
        connected: chatConnector.connected,
        connecting: connecting
      });
      
      if (!chatConnector.connected) {
        console.error('채팅 연결이 끊어졌습니다. 재연결 시도...');
        handleRetryConnection();
        return;
      }
      
      const messageData = {
        roomId: 'public',
        sender: user.nickname,
        message: input.trim()
      };
      

      chatConnector.sendMessage(messageData);
      
      setInput('');
      setError('');
    } catch (error) {
      console.error('채팅 메시지 전송 실패:', error);
      const errorMessage = error instanceof Error ? error.message : '알 수 없는 오류';
      setError(t('home.chat.send_failed') + ': ' + errorMessage);
    }
  };

  // 스크롤 자동 이동
  const prevMessagesLength = useRef(messages.length);
  const wasVisible = useRef(visible);
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (visible && container && (!wasVisible.current || messages.length > prevMessagesLength.current)) {
      container.scrollTop = container.scrollHeight;
    }
    prevMessagesLength.current = messages.length;
    wasVisible.current = visible;
  }, [messages, visible]);

  // 밴 타이머
  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (banStatus?.banned && banStatus.bannedUntil) {
      interval = setInterval(() => {
        const now = new Date().getTime();
        const endTime = new Date(banStatus.bannedUntil!).getTime();
        const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
        
        setRemainingTime(remaining);
        
        if (remaining <= 0) {
          setBanStatus(null);
          setError('');
          clearInterval(interval);
        }
      }, 1000);
    } else if (banStatus?.banned && banStatus.duration) {
      const initialSeconds = banStatus.duration * 60;
      setRemainingTime(initialSeconds);
      
      interval = setInterval(() => {
        setRemainingTime(prev => {
          const newTime = Math.max(0, prev - 1);
          if (newTime <= 0) {
            setBanStatus(null);
            setError('');
            clearInterval(interval);
          }
          return newTime;
        });
      }, 1000);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [banStatus]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const isAdmin = user?.role === 'ADMIN';

  const handleMessageBlind = (messageId: string) => {
    setMessages(prev =>
      prev.map(msg =>
        msg.id === messageId ? { ...msg, isBlinded: true } : msg
      )
    );
  };



  const handleUserBan = (username: string) => {
    setBannedUsers(prev => new Set([...prev, username]));
  };

  useEffect(() => {
    void loadInitialMessages();
  }, [loadInitialMessages]);

  useEffect(() => {
    if (user) {
      void checkBanStatus();
      statusIntervalRef.current = setInterval(checkBanStatus, 30000);
    } else {
      setBanStatus(null);
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
      }
    }

    return () => {
      if (statusIntervalRef.current) {
        clearInterval(statusIntervalRef.current);
      }
    };
  }, [checkBanStatus, user]);

  return (
    <div className="space-y-4">
      <AdminChatModal 
        isOpen={showAdminDashboard} 
        onClose={() => setShowAdminDashboard(false)} 
      />

      <div className="flex h-[min(68dvh,32rem)] flex-col rounded-xl border border-white/10 bg-[#11192b] p-4 lg:h-[600px]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold text-purple-300">💬 {t('home.chat.realtime_chat')}</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRetryConnection}
              className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded transition-colors flex items-center gap-1"
              title="채팅 재연결"
            >
              🔄 재연결
            </button>
            {isAdmin && (
              <button
                onClick={() => setShowAdminDashboard(!showAdminDashboard)}
                className="text-sm bg-purple-600 hover:bg-purple-700 text-white px-3 py-1 rounded transition-colors"
                title={t('home.chat.admin_dashboard')}
              >
                🛡️ {t('home.chat.admin')}
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          <div
            ref={scrollContainerRef}
            className="h-full overflow-y-auto pr-1 space-y-2 mb-3 scrollbar-thin scrollbar-thumb-purple-700 scrollbar-track-transparent"
            onScroll={(e) => {
              const { scrollTop } = e.currentTarget;
              if (scrollTop === 0 && hasMoreHistory && !loadingHistory) {
                loadMoreHistory();
              }
            }}
          >
            {loadingHistory && (
              <div className="text-center py-2">
                <div className="text-purple-400 text-sm">{t('home.chat.loading_history')}</div>
              </div>
            )}
            {messages.length === 0 ? (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                <div className="text-center">
                  <div className="text-2xl mb-2">🌌</div>
                  <p>{t('home.chat.no_messages')}</p>
                  {user ? (
                    <p>{t('home.chat.send_first_message')}</p>
                  ) : (
                    <p>{t('home.chat.login_to_chat')}</p>
                  )}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isMe = msg.sender === user?.nickname;
                const timestamp = new Date(msg.timestamp).toLocaleTimeString('ko-KR', {
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div key={idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                    <div
                      className={`max-w-[70%] px-3 py-2 rounded text-sm relative ${
                        isMe
                          ? 'bg-purple-600 text-white rounded-br-none'
                          : 'bg-black/40 text-white rounded-bl-none'
                      } ${
                        msg.isBlinded ? 'opacity-50 bg-gray-600' : ''
                      }`}
                    >
                      {!isMe && (
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-1">
                            <UserIconDisplay iconName={msg.senderIcon} size="xsmall" />
                            <div className="font-bold text-purple-300">{msg.sender}</div>
                          </div>
                          {isAdmin && !isMe && (
                            <AdminChatControls
                              messageId={msg.id || `${idx}`}
                              sender={msg.sender}
                              isBlinded={msg.isBlinded}
                              onMessageBlind={handleMessageBlind}
                              onMessageUnblind={() => {}}
                              onUserBan={handleUserBan}
                            />
                          )}
                        </div>
                      )}
                      <div>
                        {msg.isBlinded ? (
                          <span className="text-gray-400 italic">
                            🙈 {t('home.chat.message_blinded')}
                          </span>
                        ) : (
                          msg.message
                        )}
                      </div>
                      <div className={`text-xs mt-1 opacity-70 ${
                        isMe ? 'text-purple-200' : 'text-gray-400'
                      }`}>
                        {timestamp}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm">
            {connecting && (
              <>
                <div className="w-2 h-2 bg-yellow-300 rounded-full animate-pulse"></div>
                <span className="text-yellow-300">{t('home.chat.connecting')}</span>
              </>
            )}
            {connected && !connecting && !connectionError && (
              <>
                <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                <span className="text-green-400">{t('home.chat.connected')}</span>
              </>
            )}
            {connectionError && !connecting && (
              <>
                <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                <span className="text-red-400">{connectionError}</span>
              </>
            )}
            {error && !connectionError && !connecting && (
              <>
                <div className="w-2 h-2 bg-red-400 rounded-full"></div>
                <span className="text-red-400">{error}</span>
              </>
            )}
          </div>
        </div>

        {(banStatus?.banned || bannedUsers.has(user?.nickname || '')) && (
          <div className="mb-2 p-3 bg-red-900/50 border border-red-500 rounded-lg animate-pulse">
            <div className="text-red-300 text-sm font-semibold flex items-center justify-between">
              <span>🚫 {t('home.chat.chat_restricted')}</span>
              {remainingTime > 0 && (
                <span className="text-orange-300 font-mono text-lg">
                  {formatTime(remainingTime)}
                </span>
              )}
            </div>
            <div className="text-red-200 text-xs mt-1">
              {t('home.chat.reason')}: {banStatus?.reason || t('home.chat.admin_restriction')}
            </div>
            {remainingTime > 0 && (
              <div className="text-red-200 text-xs mt-1">
                {t('home.chat.remaining_time')}: {Math.floor(remainingTime / 60)}{t('home.chat.minutes')} {remainingTime % 60}{t('home.chat.seconds')}
              </div>
            )}
          </div>
        )}

        {user ? (
          <div className="flex items-end gap-0">
            <input
              type="text"
              className={`flex-1 min-w-0 px-3 py-2 rounded-l text-white placeholder-gray-400 ${
                banStatus?.banned || bannedUsers.has(user?.nickname || '')
                  ? 'bg-red-900/30 border border-red-500 cursor-not-allowed' 
                  : 'bg-black/30'
              }`}
              placeholder={(banStatus?.banned || bannedUsers.has(user?.nickname || '')) ? t('home.chat.chat_suspended') : t('home.chat.placeholder')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
              disabled={connecting || !!connectionError || banStatus?.banned || bannedUsers.has(user?.nickname || '')}
            />
            <EmojiPicker
              onEmojiSelect={(emoji) => setInput(prev => prev + emoji)}
              className="border-l-0 flex-shrink-0"
            />
            <button
              onClick={sendMessage}
              className={`px-3 py-2 rounded-r transition flex-shrink-0 ${
                banStatus?.banned || bannedUsers.has(user?.nickname || '')
                  ? 'bg-red-600 cursor-not-allowed'
                  : 'bg-purple-600 hover:bg-purple-700'
              } text-white text-sm`}
              disabled={connecting || !!connectionError || banStatus?.banned || bannedUsers.has(user?.nickname || '')}
            >
              {(banStatus?.banned || bannedUsers.has(user?.nickname || '')) ? t('home.chat.banned') : t('home.chat.send')}
            </button>
          </div>
        ) : (
          <input
            type="text"
            className="w-full px-3 py-2 rounded bg-black/30 text-gray-400 cursor-not-allowed"
            placeholder={t('home.chat.login_required')}
            disabled
          />
        )}
      </div>
    </div>
  );
}
