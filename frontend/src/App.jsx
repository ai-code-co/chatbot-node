import { useState } from "react";
import { sendChatMessage, uploadFiles } from "./api";
import ChatInput from "./components/ChatInput";
import MessageBubble from "./components/MessageBubble";

const App = () => {
  const [messages, setMessages] = useState([]);

  const handleSendMessage = async (inputMessage, files = []) => {
    console.log("🟦 handleSendMessage called");
    console.log("📝 Input message:", inputMessage);
    console.log("📎 Files received by frontend:", files);

    // If files were attached → show them as user's uploaded bubbles
    if (files.length > 0) {
      console.log("📤 Uploading files to backend...");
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

      // Upload files to backend but do NOT show summary
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      console.log("📦 FormData prepared with files:", formData);
      await uploadFiles(formData);
      console.log("✅ Files successfully uploaded");
    }

    if (inputMessage.trim()) {
      console.log("💬 Adding user text message to UI");
      setMessages((prev) => [...prev, { sender: "user", text: inputMessage }]);
    }

    try {
      console.log("🌐 Sending message to backend:", inputMessage);
      const res = await sendChatMessage(inputMessage);

      console.log("📥 Backend response received:", res);

      const botReply =
        typeof res === "string"
          ? res
          : res?.data?.data || res?.data || "No reply";

      console.log("🤖 Adding bot reply to UI:", botReply);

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
    <div className="h-screen w-full bg-gray-100 flex flex-col">

      <div className="p-4 bg-blue-600 text-white font-bold text-xl">
        LangChain Memory Chatbot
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
      </div>


      <ChatInput onSend={handleSendMessage} />
    </div>
  );
};

export default App;