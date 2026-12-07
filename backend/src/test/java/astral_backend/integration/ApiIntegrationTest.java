package astral_backend.integration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Test de bout en bout sur un vrai serveur HTTP (base H2 en mémoire) :
 * authentification JWT, protection des endpoints, règles métier produit -> stock -> mouvement.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Value("${local.server.port}")
    int port;

    private final HttpClient client = HttpClient.newHttpClient();

    private HttpResponse<String> call(String method, String path, String token, String body) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json");
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private String loginAsAdmin() throws Exception {
        HttpResponse<String> response = call("POST", "/api/auth/login", null,
                "{\"username\":\"admin\",\"password\":\"Test@12345\"}");
        assertEquals(200, response.statusCode());
        Matcher m = Pattern.compile("\"accessToken\":\"([^\"]+)\"").matcher(response.body());
        assertTrue(m.find(), "accessToken absent : " + response.body());
        return m.group(1);
    }

    private static long idOf(String json) {
        Matcher m = Pattern.compile("\"id\":(\\d+)").matcher(json);
        assertTrue(m.find(), "id absent : " + json);
        return Long.parseLong(m.group(1));
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        assertEquals(401, call("GET", "/api/products", null, null).statusCode());
        assertEquals(200, call("GET", "/api/health", null, null).statusCode());
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        HttpResponse<String> response = call("POST", "/api/auth/login", null,
                "{\"username\":\"admin\",\"password\":\"mauvais\"}");
        assertEquals(401, response.statusCode());
    }

    @Test
    void productStockMovementFlow() throws Exception {
        String token = loginAsAdmin();

        HttpResponse<String> created = call("POST", "/api/products", token,
                "{\"reference\":\"tst001\",\"name\":\"Peinture test\",\"category\":\"Test\",\"description\":\"d\",\"unit\":\"L\"}");
        assertEquals(201, created.statusCode(), created.body());
        assertTrue(created.body().contains("\"reference\":\"TST001\""));

        // Référence unique
        HttpResponse<String> duplicate = call("POST", "/api/products", token,
                "{\"reference\":\"TST001\",\"name\":\"Doublon\",\"unit\":\"L\"}");
        assertEquals(409, duplicate.statusCode());

        // Le stock du produit est créé automatiquement
        HttpResponse<String> stocks = call("GET", "/api/stocks?type=PRODUCT", token, null);
        assertEquals(200, stocks.statusCode());
        Matcher m = Pattern.compile("\"id\":(\\d+),\"itemType\":\"PRODUCT\",\"itemId\":\\d+,\"reference\":\"TST001\"").matcher(stocks.body());
        assertTrue(m.find(), stocks.body());
        long stockId = Long.parseLong(m.group(1));

        HttpResponse<String> in = call("POST", "/api/stocks/movements", token,
                "{\"stockId\":" + stockId + ",\"movementType\":\"IN\",\"quantity\":100,\"description\":\"Réception\"}");
        assertEquals(201, in.statusCode(), in.body());

        HttpResponse<String> tooMuch = call("POST", "/api/stocks/movements", token,
                "{\"stockId\":" + stockId + ",\"movementType\":\"OUT\",\"quantity\":150}");
        assertEquals(409, tooMuch.statusCode(), tooMuch.body());

        HttpResponse<String> negative = call("POST", "/api/stocks/movements", token,
                "{\"stockId\":" + stockId + ",\"movementType\":\"IN\",\"quantity\":-5}");
        assertEquals(400, negative.statusCode());

        HttpResponse<String> out = call("POST", "/api/stocks/movements", token,
                "{\"stockId\":" + stockId + ",\"movementType\":\"OUT\",\"quantity\":40}");
        assertEquals(201, out.statusCode(), out.body());
        assertTrue(out.body().contains("\"quantity\":60"), out.body());

        assertEquals(200, call("GET", "/api/analytics/dashboard", token, null).statusCode());
    }
}
