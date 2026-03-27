import { useState } from "react";

const BookingForm = ({ onSubmit }) => {
  const [form, setForm] = useState({
    visitorName: "",
    phone: "",
    email: "",
    purpose: "",
    startTime: "",
  });

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form
      className="p-4 hidden bg-white rounded-xl shadow-md space-y-3"
      onSubmit={handleSubmit}
    >
      <h3 className="text-lg font-semibold">Enter Appointment Details</h3>

      <input
        type="text"
        name="visitorName"
        placeholder="Your Name"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        type="text"
        name="phone"
        placeholder="Phone Number"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        type="email"
        name="email"
        placeholder="Email"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        type="text"
        name="purpose"
        placeholder="Purpose"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        type="text"
        name="startTime"
        placeholder="Start Time ISO"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <button className="bg-blue-600 text-white px-4 py-2 rounded w-full">
        Book Appointment
      </button>
    </form>
  );
};

export default BookingForm;