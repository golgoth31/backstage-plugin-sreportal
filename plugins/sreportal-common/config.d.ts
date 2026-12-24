export interface Config {
  sreportal?: {
    /**
     * SRE Portal origin, for example https://sreportal.example.com.
     * A trailing slash is accepted.
     * @visibility backend
     */
    baseUrl: string;

    /**
     * Optional bearer token, sent as `Authorization: Bearer <token>` on SRE Portal calls.
     * @visibility secret
     */
    token?: string;

    /**
     * Optional API key, sent as `X-API-Key` on SRE Portal calls.
     * @visibility secret
     */
    apiKey?: string;
  };
}
