import axios from 'axios';
import { BASE_URLS } from './../Constants';
import { getSanitizedToken, isStringNullorEmpty } from '../Utils';

const apiClient = axios.create({
  baseURL: BASE_URLS.API_BASE_URL,
  timeout: 35000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor
apiClient.interceptors.request.use(
  (config) => {

    const token = getSanitizedToken();
    if (config?.requireApiKey === false) {
      return config;
    }
    else {
      const storedApiKey = localStorage.getItem('apiKey');
      if (!isStringNullorEmpty(token)) {
        config.headers.Authorization = token;
      }
      if (storedApiKey) {
        config.headers.ApiKey = storedApiKey;
      } else {
        console.warn('apiKey not set in localStorage');
      }
      return config;
    }
  },
  (error) => Promise.reject(error)
);

// Response Interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    console.error('API Error:', error.response || error.message);
    return Promise.reject('Something went wrong, please try again later');
  }
);

export default apiClient;