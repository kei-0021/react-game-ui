import type { RoomState } from '@/types/roomState.js';
import type { ChatMessageData, ChatRoomData, ChatSendData } from '@/types/socketData.js';
import type { Server, Socket } from 'socket.io';

const MAX_MESSAGE_LENGTH = 500;
const MAX_CHAT_HISTORY = 100;

export function registerChatListeners(socket: Socket, io: Server, activeRooms: Map<string, RoomState>) {
  socket.on('chat:history:get', ({ roomId }: ChatRoomData) => {
    const state = activeRooms.get(roomId);
    const player = state?.players.find((item) => item.socketId === socket.id);
    if (!state || !player) return;

    socket.emit('chat:history', state.chatHistory);
  });

  socket.on('chat:send', ({ roomId, message }: ChatSendData) => {
    const state = activeRooms.get(roomId);
    const player = state?.players.find((item) => item.socketId === socket.id);
    if (!state || !player || typeof message !== 'string') return;

    const trimmedMessage = message.trim();
    if (!trimmedMessage || trimmedMessage.length > MAX_MESSAGE_LENGTH) return;

    const chatMessage: ChatMessageData = {
      playerId: player.id,
      playerName: player.name,
      playerColor: player.color,
      avatarDataUrl: player.avatarDataUrl,
      message: trimmedMessage,
      sentAt: Date.now(),
    };
    state.chatHistory = [...state.chatHistory, chatMessage].slice(-MAX_CHAT_HISTORY);
    io.to(roomId).emit('chat:message', chatMessage);
  });
}
