import React from 'react';
import { AppRouter } from './components/AppRouter';
import { Toaster } from './components/ui/sonner';

export default function App() {
  return (
    <>
      <AppRouter />
      <Toaster 
        position="top-right"
        richColors
        closeButton
      />
    </>
  );
}