import { useState, useRef } from "react";

const ChatInput = ({ onSend }) => {
  const [input, setInput] = useState("");
  const [files, setFiles] = useState([]);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    setFiles(Array.from(e.target.files));
  };

  const handleSend = () => {
    if (!input.trim() && files.length === 0) return;

    onSend(input, files);
    setInput("");
    setFiles([]);
  };

  return (
    <div className="p-4 b flex shadow-2xl flex-col gap-2 bg-transparent">

      {/* Show selected files */}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-1">
          {files.map((file, index) => (
            <div key={index} className="glass bg-blue-500/90 text-white text-xs px-3 py-1 rounded-lg">
              📄 {file.name}
            </div>
          ))}
        </div>
      )}

      {/* Input Row */}
      <div className="flex gap-2 bg-white/40 items-center glass-input px-3 py-2 rounded-2xl shadow-lg">

        {/* Add File Button */}
        <button
          onClick={() => fileInputRef.current.click()}
          className="glass-button bg-blue-500/90 text-white px-3 py-2 rounded-xl"
        >
          ➕
        </button>

        <input
          type="file"
          ref={fileInputRef}
          multiple
          className="hidden"
          onChange={handleFileChange}
        />

        {/* Message Input */}
        <input
          type="text"
          className="flex-1 glass-input shadow px-3 py-2 rounded-xl focus:outline-none"
          placeholder="Type your message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
        />

        {/* Send Button */}
        <button
          onClick={handleSend}
          className="glass-button bg-blue-500/90 text-white font-semibold px-4 py-2 rounded-xl"
        >
          ➤
        </button>
      </div>
    </div>
  );
};

export default ChatInput;