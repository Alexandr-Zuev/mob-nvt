/**
 * Constants for Wi-Fi connection to ESP8266 scales
 */

/** Default port for ESP8266 HTTP server */
export const DEFAULT_WIFI_PORT = 80;

/** Default IP of ESP8266 in AP mode (access point) */
export const DEFAULT_ESP8266_IP = '192.168.4.1';

/** Default IP of ESP8266 in STA mode (router DHCP) */
export const DEFAULT_ESP8266_STA_IP = '192.168.1.100';

/** HTTP endpoint for weight request on ESP8266 */
export const ESP8266_WEIGHT_ENDPOINT = '/weight';

/** Fallback endpoint if /weight is not available */
export const ESP8266_ROOT_ENDPOINT = '/';

/** Connection timeout to Wi-Fi device (ms) */
export const CONNECTION_TIMEOUT_MS = 5000;

/** Maximum number of reconnect attempts */
export const MAX_RECONNECT_ATTEMPTS = 3;

/** Reconnect interval (ms) */
export const RECONNECT_INTERVAL_MS = 3000;

/** IP address validation regex */
export const IP_ADDRESS_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

/** Hostname validation regex */
export const HOSTNAME_REGEX = /^[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]*[a-zA-Z0-9])?)*$/;

/** Maximum hostname length */
export const MAX_HOSTNAME_LENGTH = 253;

/** Maximum IP address length */
export const MAX_IP_LENGTH = 15;

/** Wi-Fi profile for scales - TCP/IP */
export const WIFI_PROFILE_TCP = 'TCP';

/** Polling interval when no data (ms) */
export const POLL_INTERVAL_MS = 500;

/** Maximum packet size (bytes) */
export const MAX_PACKET_SIZE = 4096;
