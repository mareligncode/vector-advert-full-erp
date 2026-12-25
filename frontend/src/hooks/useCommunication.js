import { useContext } from 'react';
import { CommunicationContext } from '../context/communicationContextObject';

export const useCommunication = () => {
  const ctx = useContext(CommunicationContext);
  if (!ctx) {
    throw new Error('useCommunication must be used within a CommunicationProvider');
  }
  return ctx;
};
