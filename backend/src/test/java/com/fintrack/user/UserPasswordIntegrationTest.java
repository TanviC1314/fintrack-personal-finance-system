package com.fintrack.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fintrack.support.PostgresTestContainerConfig;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** PUT /api/v1/users/me/password: who may change a password, and what the password becomes. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestContainerConfig.class)
class UserPasswordIntegrationTest {

    private static final String PASSWORD = "s3curePass";
    private static final String NEW_PASSWORD = "n3wSecret1";

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;

    /** A registered user: the email they log in with and the Authorization header for their token. */
    private record Account(String email, String authorization) {
    }

    private Account register() throws Exception {
        String email = "user-" + UUID.randomUUID() + "@example.com";
        mockMvc.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("name", "Password Tester", "email", email, "password", PASSWORD))))
                .andExpect(status().isCreated());
        return new Account(email, "Bearer " + token(email, PASSWORD));
    }

    private String token(String email, String password) throws Exception {
        String body = login(email, password).getResponse().getContentAsString();
        return objectMapper.readTree(body).get("accessToken").asText();
    }

    private MvcResult login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andReturn();
    }

    private int change(String authorization, String current, String replacement) throws Exception {
        var request = put("/api/v1/users/me/password")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(
                        Map.of("currentPassword", current, "newPassword", replacement)));
        if (authorization != null) {
            request = request.header(HttpHeaders.AUTHORIZATION, authorization);
        }
        return mockMvc.perform(request).andReturn().getResponse().getStatus();
    }

    @Test
    void changesThePasswordSoOnlyTheNewOneLogsIn() throws Exception {
        Account account = register();

        assertThat(change(account.authorization(), PASSWORD, NEW_PASSWORD)).isEqualTo(204);

        assertThat(login(account.email(), NEW_PASSWORD).getResponse().getStatus()).isEqualTo(200);
        assertThat(login(account.email(), PASSWORD).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void rejectsAWrongCurrentPasswordAndKeepsTheOldOne() throws Exception {
        Account account = register();

        assertThat(change(account.authorization(), "wrongPass1", NEW_PASSWORD)).isEqualTo(400);

        assertThat(login(account.email(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
        assertThat(login(account.email(), NEW_PASSWORD).getResponse().getStatus()).isEqualTo(401);
    }

    @Test
    void rejectsReusingThePasswordTheAccountAlreadyHas() throws Exception {
        Account account = register();

        assertThat(change(account.authorization(), PASSWORD, PASSWORD)).isEqualTo(400);

        assertThat(login(account.email(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void rejectsANewPasswordThatBreaksTheRegistrationRules() throws Exception {
        Account account = register();

        assertThat(change(account.authorization(), PASSWORD, "short1")).isEqualTo(400);
        assertThat(change(account.authorization(), PASSWORD, "nodigitshere")).isEqualTo(400);

        assertThat(login(account.email(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void refusesACallerWithNoToken() throws Exception {
        Account account = register();

        assertThat(change(null, PASSWORD, NEW_PASSWORD)).isEqualTo(401);

        assertThat(login(account.email(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void changesOnlyTheCallersOwnPassword() throws Exception {
        Account caller = register();
        Account other = register();

        assertThat(change(caller.authorization(), PASSWORD, NEW_PASSWORD)).isEqualTo(204);

        // The other account registered with the same password and must be untouched by it.
        assertThat(login(other.email(), PASSWORD).getResponse().getStatus()).isEqualTo(200);
        assertThat(login(other.email(), NEW_PASSWORD).getResponse().getStatus()).isEqualTo(401);
    }
}
