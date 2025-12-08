import { useState } from "react";

const CheckinForm = ({ onSubmit }) => {
  const [form, setForm] = useState({
    visitorName: "",
    meetingWith: "",
    phone: "",
    email: "",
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
      <h3 className="text-lg font-semibold">Visitor Check-in</h3>

      <input
        name="visitorName"
        placeholder="Your Name"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        name="meetingWith"
        placeholder="Meeting With"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        name="phone"
        placeholder="Phone"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <input
        name="email"
        placeholder="Email"
        onChange={handleChange}
        className="border p-2 w-full rounded"
      />

      <button className="bg-green-600 text-white px-4 py-2 rounded w-full">
        Submit Check-in
      </button>
    </form>
  );
};

export default CheckinForm;