const SlotPicker = ({ date, slots, onSelectSlot }) => {
  return (
    <div className="p-3 bg-white rounded-xl shadow-md">
      <h3 className="text-lg font-semibold mb-2">
        Available Slots for {date}
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {slots.map((slot, idx) => (
          <button
            key={idx}
            disabled={!slot.available}
            onClick={() => onSelectSlot(slot)}
            className={`p-2 rounded-md ${
              slot.available
                ? "bg-green-500 text-white"
                : "bg-gray-300 text-gray-600 cursor-not-allowed"
            }`}
          >
            {new Date(slot.startTime).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </button>
        ))}
      </div>
    </div>
  );
};

export default SlotPicker;