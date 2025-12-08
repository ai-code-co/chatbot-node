import { useState } from "react";
import { sendChatMessage, uploadFiles } from "./api";
import ChatInput from "./components/ChatInput";
import MessageBubble from "./components/MessageBubble";

const App = () => {
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Hello! Welcome to our service. I’m your virtual receptionist. How may I assist you today?",
    },
  ]);

  const handleSendMessage = async (inputMessage, files = []) => {
    if (files.length > 0) {

      files.forEach((file) => {
        setMessages((prev) => [
          ...prev,
          {
            sender: "user",
            type: "file_upload",
            file,
            filename: file.name,
          },
        ]);
      });

      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      await uploadFiles(formData);
    }

    if (inputMessage.trim()) {
      setMessages((prev) => [...prev, { sender: "user", text: inputMessage }]);
    }

    try {
      const res = await sendChatMessage(inputMessage);

      const botReply =
        typeof res === "string"
          ? res
          : res?.data?.data || res?.data || "No reply";


      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: botReply },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Error connecting to server." },
      ]);
    }
  };

  return (
    <div className="h-screen w-full bg-gray-300 flex flex-col">

      <div className="p-4 bg-blue-600 text-white font-bold text-xl">
        LangChain Memory Chatbot
      </div>


      <div className="flex-1  overflow-y-scroll p-4 space-y-3 flex flex-col">
        {messages.map((m, idx) => (
          <MessageBubble
            key={idx}
            sender={m.sender}
            text={m.text}
            type={m.type}
            file={m.file}
            filename={m.filename}
            summary={m.summary}
          />
        ))}
      </div>


      <ChatInput onSend={handleSendMessage} />
    </div>
  );
};

export default App;