import CircuitBreaker from 'opossum';
import axios from 'axios';
import { ollamaClient } from './ollama.client';
import { logger } from '../../../../lib/logger';

async function callOllama(body: unknown) {
  return ollamaClient.post('/api/chat', body);
}

export const ollamaBreaker = new CircuitBreaker(callOllama, {
  timeout: 380000,
  errorThresholdPercentage: 50,
  resetTimeout: 30000,
  rollingCountTimeout: 60000,
  rollingCountBuckets: 10,

  errorFilter: (error: Error) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;

      // Don't count permanent client errors as breaker failures.
      if (
        status &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 429
      ) {
        return true;
      }
    }

    return false;
  },
});

ollamaBreaker.on('open', () =>
  logger.warn('Ollama circuit breaker OPENED')
);

ollamaBreaker.on('halfOpen', () =>
  logger.warn('Ollama circuit breaker HALF-OPEN')
);

ollamaBreaker.on('close', () =>
  logger.info('Ollama circuit breaker CLOSED')
);





// import CircuitBreaker from 'opossum';
// import { ollamaClient } from './ollama.client';
// //import { withRetry } from '../../retry';
// import { logger } from '../../../../lib/logger';

// async function callOllama(body: unknown) {
//   return ollamaClient.post('/api/chat', body)
// }

// export const ollamaBreaker = new CircuitBreaker(callOllama, {
//   timeout: 380000,
//   errorThresholdPercentage: 50,
//   resetTimeout: 30000,
//   rollingCountTimeout: 60000,
//   rollingCountBuckets: 10,
// });

// ollamaBreaker.on('open', () =>
//   logger.warn('Ollama circuit breaker OPENED')
// );

// ollamaBreaker.on('halfOpen', () =>
//   logger.warn('Ollama circuit breaker HALF-OPEN')
// );

// ollamaBreaker.on('close', () =>
//   logger.info('Ollama circuit breaker CLOSED')
// );