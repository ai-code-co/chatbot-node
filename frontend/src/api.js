import axios from "axios";

const API = axios.create({
  baseURL: "http://localhost:3000",
});

export const sendChatMessage = async (message) => {

    const res = await API.post("/chat", { message });
    return res.data;

};

export const uploadFiles = async (formData) => {

    const res = await API.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return res.data;

};