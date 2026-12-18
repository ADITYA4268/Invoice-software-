export const environment = {
  production: false,
  frontendUrl: 'https://koto.srindustries.tech',
  apiUrl:
    typeof window !== 'undefined' && window.location.port === '4200'
      ? 'http://localhost:3001/api/v1'
      : 'https://koto.srindustries.tech/api/v1',
};
