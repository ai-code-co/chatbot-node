import { useState, useEffect, useRef } from "react";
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
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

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

    setLoading(true);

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
      setLoading(false);
    } catch (err) {
      console.error("Chat request failed:", err);
      setMessages((prev) => [
        ...prev,
        { sender: "bot", text: "Error connecting to server." },
      ]);
      setLoading(false);
    }
  };

  return (
    <div className="h-screen w-full bg-gray-300 flex flex-col">

      <div className="p-4 bg-blue-600 text-white font-bold text-xl">
        Receptionist Chatbot
      </div>


      <div className="flex-1 overflow-y-scroll p-4 space-y-3 flex flex-col">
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

        {loading && (
          <div className="flex items-center gap-2 text-gray-500 text-sm italic">
            <span className="animate-spin not-italic">⏳</span> Thinking...
          </div>
        )}

        <div ref={chatEndRef} />
      </div>


      <ChatInput onSend={handleSendMessage} />
    </div>
  );
};

export default App;