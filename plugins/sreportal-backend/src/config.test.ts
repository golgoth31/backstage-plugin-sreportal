import { ConfigReader } from '@backstage/config';
import { readSreportalConfig } from './config';

const mockConfig = (sreportal?: object) =>
  new ConfigReader(sreportal === undefined ? {} : { sreportal });

describe('readSreportalConfig', () => {
  test('missing baseUrl fails with the config key in the message', () => {
    expect(() => readSreportalConfig(mockConfig({}))).toThrow(
      /sreportal\.baseUrl/,
    );
  });

  test('missing sreportal section fails with the config key in the message', () => {
    expect(() => readSreportalConfig(mockConfig())).toThrow(
      /sreportal\.baseUrl/,
    );
  });

  test('reads baseUrl only when no credentials are configured', () => {
    expect(
      readSreportalConfig(mockConfig({ baseUrl: 'http://sreportal.test' })),
    ).toEqual({
      baseUrl: 'http://sreportal.test',
      token: undefined,
      apiKey: undefined,
    });
  });

  test('strips trailing slashes from baseUrl', () => {
    expect(
      readSreportalConfig(mockConfig({ baseUrl: 'http://sreportal.test//' }))
        .baseUrl,
    ).toBe('http://sreportal.test');
  });

  test('reads token and apiKey', () => {
    expect(
      readSreportalConfig(
        mockConfig({
          baseUrl: 'http://sreportal.test',
          token: 'jwt-token',
          apiKey: 'secret-key',
        }),
      ),
    ).toEqual({
      baseUrl: 'http://sreportal.test',
      token: 'jwt-token',
      apiKey: 'secret-key',
    });
  });
});
