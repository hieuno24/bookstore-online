import axios from 'axios';

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
});

// Lấy token hợp lệ (tránh gửi nhầm chuỗi "undefined" hoặc "null")
function getValidToken() {
  const directToken = localStorage.getItem('token');
  if (directToken && directToken !== 'undefined' && directToken !== 'null') {
    return directToken;
  }
  try {
    const savedUser = JSON.parse(localStorage.getItem('user') || 'null');
    const userToken = savedUser?.token || savedUser?.accessToken || savedUser?.jwt;
    if (userToken && userToken !== 'undefined' && userToken !== 'null') {
      return userToken;
    }
  } catch {
    // Bỏ qua lỗi parse JSON
  }
  return null;
}

axiosClient.interceptors.request.use(
  (config) => {
    const token = getValidToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      delete config.headers.Authorization;
    }

    // Nếu gửi FormData (upload ảnh sách), để trình duyệt tự gắn boundary multipart
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Tự động phục hồi nếu token cũ hết hạn khi gọi các API đọc dữ liệu công khai
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      (status === 401 || status === 403) &&
      originalRequest &&
      !originalRequest._retry &&
      originalRequest.method?.toLowerCase() === 'get'
    ) {
      originalRequest._retry = true;
      localStorage.removeItem('token');
      delete originalRequest.headers.Authorization;
      return axiosClient(originalRequest);
    }

    return Promise.reject(error);
  }
);

export default axiosClient;