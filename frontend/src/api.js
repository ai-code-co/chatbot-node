import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:3000",
});

export const sendChatMessage = async (message) => {
  try {
    const res = await API.post("/chat", { message });
    return res.data;
  } catch (error) {
    throw error;
  }
};

export const uploadFiles = async (formData) => {
  try {
    const res = await API.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;
  } catch (error) {
    throw error;
  }
};