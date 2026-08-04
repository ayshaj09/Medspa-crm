import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import BookingPage from './pages/BookingPage.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/book/:workspaceSubdomain" element={<BookingPage />} />
        <Route path="*" element={<Navigate to="/book/demo-medspa" replace />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
