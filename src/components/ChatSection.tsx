import type { RoomId } from '@/types/definition.js';
import type { ChatMessageData } from '@/types/socketData.js';
import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import styles from './ChatSection.module.css';

interface ChatSectionProps {
  /** 参加済みルームのSocket.IO接続。nullの場合は送信操作を無効にします。 */
  socket: Socket | null;
  /** チャット履歴とメッセージを表示するルームID。 */
  roomId: RoomId;
}

const MAX_MESSAGE_LENGTH = 500;

export function ChatSection({ socket, roomId }: ChatSectionProps) {
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [message, setMessage] = useState('');
  const messageListRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    setMessages([]);
    if (!socket) return;

    const onHistory = (history: ChatMessageData[]) => setMessages(history);
    const onMessage = (nextMessage: ChatMessageData) => {
      setMessages((current) => [...current, nextMessage].slice(-100));
    };

    socket.on('chat:history', onHistory);
    socket.on('chat:message', onMessage);
    socket.emit('chat:history:get', { roomId });

    return () => {
      socket.off('chat:history', onHistory);
      socket.off('chat:message', onMessage);
    };
  }, [socket, roomId]);

  useEffect(() => {
    const messageList = messageListRef.current;
    if (messageList) messageList.scrollTop = messageList.scrollHeight;
  }, [messages]);

  const sendMessage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedMessage = message.trim();
    if (!socket || !trimmedMessage) return;

    socket.emit('chat:send', { roomId, message: trimmedMessage });
    setMessage('');
  };

  return (
    <section className={styles.chatSection} aria-label="チャット">
      <h2 className={styles.heading}>チャット</h2>
      <ol ref={messageListRef} className={styles.messageList} aria-live="polite" aria-relevant="additions">
        {messages.map((entry, index) => (
          <li className={styles.message} key={index}>
            <span className={styles.sender}>
              <span className={styles.avatar} style={{ backgroundColor: entry.playerColor }} aria-hidden="true">
                {entry.avatarDataUrl ? (
                  <img className={styles.avatarImage} src={entry.avatarDataUrl} alt="" />
                ) : (
                  Array.from(entry.playerName.trim())[0] || '?'
                )}
              </span>
              <span className={styles.playerName}>{entry.playerName}</span>
            </span>
            <span className={styles.messageText}>{entry.message}</span>
          </li>
        ))}
      </ol>
      <form className={styles.composer} onSubmit={sendMessage}>
        <input
          aria-label="メッセージ"
          className={styles.input}
          value={message}
          maxLength={MAX_MESSAGE_LENGTH}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="メッセージを入力"
        />
        <button className={styles.sendButton} type="submit" disabled={!socket || !message.trim()}>
          送信
        </button>
      </form>
    </section>
  );
}
