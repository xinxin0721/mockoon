import { deepStrictEqual, strictEqual } from 'node:assert';
import { describe, it } from 'node:test';
import { CurlCommandBuilder } from '../../src/renderer/app/libs/curl-command-builder.lib';

describe('CurlCommandBuilder', () => {
  describe('withMethod', () => {
    it('should output only --head for HEAD method', () => {
      const cmd = new CurlCommandBuilder().withMethod('HEAD').build();
      strictEqual(cmd, 'curl --head');
    });

    it('should output only --head for lowercase head', () => {
      const cmd = new CurlCommandBuilder().withMethod('head').build();
      strictEqual(cmd, 'curl --head');
    });

    it('should output --request GET for GET method', () => {
      const cmd = new CurlCommandBuilder().withMethod('GET').build();
      strictEqual(cmd, 'curl --request GET');
    });

    it('should output --request POST for POST method', () => {
      const cmd = new CurlCommandBuilder().withMethod('POST').build();
      strictEqual(cmd, 'curl --request POST');
    });

    it('should output --request PUT for PUT method', () => {
      const cmd = new CurlCommandBuilder().withMethod('PUT').build();
      strictEqual(cmd, 'curl --request PUT');
    });

    it('should output --request DELETE for DELETE method', () => {
      const cmd = new CurlCommandBuilder().withMethod('DELETE').build();
      strictEqual(cmd, 'curl --request DELETE');
    });

    it('should uppercase method in --request', () => {
      const cmd = new CurlCommandBuilder().withMethod('patch').build();
      strictEqual(cmd, 'curl --request PATCH');
    });
  });

  describe('withCompressionIfPresent + withHeaders (accept-encoding dedup)', () => {
    it('should add --compressed and skip accept-encoding header when gzip is present', () => {
      const headers = [
        { key: 'accept-encoding', value: 'gzip, deflate, br' },
        { key: 'host', value: 'localhost:3000' }
      ];
      const cmd = new CurlCommandBuilder()
        .withCompressionIfPresent(headers)
        .withHeaders(headers)
        .build();
      strictEqual(
        cmd,
        'curl --compressed --header "host: localhost:3000"'
      );
    });

    it('should add --compressed and skip accept-encoding for single gzip value', () => {
      const headers = [
        { key: 'Accept-Encoding', value: 'gzip' },
        { key: 'host', value: 'localhost' }
      ];
      const cmd = new CurlCommandBuilder()
        .withCompressionIfPresent(headers)
        .withHeaders(headers)
        .build();
      strictEqual(cmd, 'curl --compressed --header "host: localhost"');
    });

    it('should not add --compressed when accept-encoding is identity', () => {
      const headers = [
        { key: 'accept-encoding', value: 'identity' },
        { key: 'host', value: 'localhost' }
      ];
      const cmd = new CurlCommandBuilder()
        .withCompressionIfPresent(headers)
        .withHeaders(headers)
        .build();
      strictEqual(
        cmd,
        'curl --header "accept-encoding: identity" --header "host: localhost"'
      );
    });

    it('should not add --compressed when accept-encoding is empty', () => {
      const headers = [
        { key: 'accept-encoding', value: '' },
        { key: 'host', value: 'localhost' }
      ];
      const cmd = new CurlCommandBuilder()
        .withCompressionIfPresent(headers)
        .withHeaders(headers)
        .build();
      strictEqual(
        cmd,
        'curl --header "accept-encoding: " --header "host: localhost"'
      );
    });

    it('should not add --compressed when no accept-encoding header exists', () => {
      const headers = [{ key: 'host', value: 'localhost' }];
      const cmd = new CurlCommandBuilder()
        .withCompressionIfPresent(headers)
        .withHeaders(headers)
        .build();
      strictEqual(cmd, 'curl --header "host: localhost"');
    });

    it('should skip content-length header', () => {
      const headers = [
        { key: 'content-length', value: '42' },
        { key: 'host', value: 'localhost' }
      ];
      const cmd = new CurlCommandBuilder().withHeaders(headers).build();
      strictEqual(cmd, 'curl --header "host: localhost"');
    });
  });

  describe('full command chain', () => {
    it('should build complete GET cURL with compression', () => {
      const headers = [
        { key: 'accept-encoding', value: 'gzip, deflate, br' },
        { key: 'connection', value: 'keep-alive' },
        { key: 'host', value: 'localhost:3000' }
      ];
      const cmd = new CurlCommandBuilder()
        .withLocation()
        .withCompressionIfPresent(headers)
        .withMethod('GET')
        .withUrl('http://localhost:3000/api/test')
        .withHeaders(headers)
        .withBody('requestbody')
        .build();
      strictEqual(
        cmd,
        'curl --location --compressed --request GET "http://localhost:3000/api/test" --header "connection: keep-alive" --header "host: localhost:3000" --data-binary "requestbody"'
      );
    });

    it('should build HEAD cURL without --request HEAD', () => {
      const headers = [
        { key: 'connection', value: 'keep-alive' },
        { key: 'host', value: 'localhost:3000' }
      ];
      const cmd = new CurlCommandBuilder()
        .withLocation()
        .withMethod('HEAD')
        .withUrl('http://localhost:3000/api/test')
        .withHeaders(headers)
        .build();
      strictEqual(
        cmd,
        'curl --location --head "http://localhost:3000/api/test" --header "connection: keep-alive" --header "host: localhost:3000"'
      );
    });

    it('should build HEAD cURL with compression and no accept-encoding header', () => {
      const headers = [
        { key: 'accept-encoding', value: 'gzip' },
        { key: 'host', value: 'localhost:3000' }
      ];
      const cmd = new CurlCommandBuilder()
        .withLocation()
        .withCompressionIfPresent(headers)
        .withMethod('HEAD')
        .withUrl('http://localhost:3000/api/test')
        .withHeaders(headers)
        .build();
      strictEqual(
        cmd,
        'curl --location --compressed --head "http://localhost:3000/api/test" --header "host: localhost:3000"'
      );
    });

    it('should build cURL without body when body is empty', () => {
      const cmd = new CurlCommandBuilder()
        .withLocation()
        .withMethod('GET')
        .withUrl('http://localhost:3000/api/test')
        .withBody('')
        .build();
      strictEqual(
        cmd,
        'curl --location --request GET "http://localhost:3000/api/test"'
      );
    });

    it('should escape double quotes in URL and body', () => {
      const cmd = new CurlCommandBuilder()
        .withMethod('POST')
        .withUrl('http://localhost/path?q="test"')
        .withBody('{"key":"value"}')
        .build();
      strictEqual(
        cmd,
        'curl --request POST "http://localhost/path?q=\\"test\\"" --data-binary "{\\"key\\":\\"value\\"}"'
      );
    });
  });
});
