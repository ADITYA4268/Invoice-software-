export const environment = {
  production: false,
  frontendUrl: 'https://sedna.srindustries.tech',
  apiUrl:
    typeof window !== 'undefined' && window.location.port === '4200'
      ? 'http://localhost:5000/api/v1'
      : 'https://sedna.srindustries.tech/api/v1',
};
