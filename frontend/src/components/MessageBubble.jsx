const MessageBubble = ({ sender, text, filename }) => {
  const isUser = sender === "user";

  return (
    <div
      className={`
        max-w-xs p-3 bg-white rounded-2xl shadow-md 
        ${isUser 
          ? "glass-dark text-black self-end ml-auto" 
          : "glass text-black"
        }
      `}
    >
      {isUser && filename && (
        <div className="text-xs font-semibold mb-1 opacity-80">
          📄 {filename}
        </div>
      )}

      <div>{text}</div>
    </div>
  );
};

export default MessageBubble;