import React from 'react';
import LoadingState from '../../components/common/LoadingState';

const Loading: React.FC = () => (
  <LoadingState
    message="Estamos preparando el sitio..."
    description="Solo tomará unos segundos."
  />
);

export default Loading;
