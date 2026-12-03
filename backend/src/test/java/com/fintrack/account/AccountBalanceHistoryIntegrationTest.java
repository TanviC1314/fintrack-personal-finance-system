package com.fintrack.account;

import static org.hamcrest.Matchers.closeTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fintrack.support.PostgresTestContainerConfig;
import com.fintrack.support.TestApi;
import com.fintrack.support.TestUsers;
import com.fintrack.support.TestUsers.Session;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestContainerConfig.class)
class AccountBalanceHistoryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;

    private TestApi api;
    private Session alice;
    private Session bob;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mockMvc, objectMapper);
        TestUsers users = new TestUsers(mockMvc, objectMapper);
        alice = users.registerAndLogin("Alice");
        bob = users.registerAndLogin("Bob");
    }

    private String history(Session as, UUID accountId, int days) throws Exception {
        return "/api/v1/accounts/" + accountId + "/balance-history?days=" + days;
    }

    @Test
    void emptyAccountReturnsAFlatLineAtOpeningBalance() throws Exception {
        UUID accountId = api.createAccount(alice, "Savings", "250.00");

        mockMvc.perform(get(history(alice, accountId, 5))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currency").value("EUR"))
                .andExpect(jsonPath("$.points", hasSize(5)))
                .andExpect(jsonPath("$.points[0].balance").value(closeTo(250.0, 0.001)))
                .andExpect(jsonPath("$.points[4].balance").value(closeTo(250.0, 0.001)));
    }

    @Test
    void transactionsOnTheSameDayAdjustTheClosingBalance() throws Exception {
        UUID accountId = api.createAccount(alice, "Current", "100.00");
        String today = LocalDate.now().toString();
        api.createTransaction(alice, accountId, "INCOME", "50.00", null, today);
        api.createTransaction(alice, accountId, "EXPENSE", "30.00", null, today);

        mockMvc.perform(get(history(alice, accountId, 1))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.points", hasSize(1)))
                // 100 (opening) + 50 (income) − 30 (expense) = 120
                .andExpect(jsonPath("$.points[0].balance").value(closeTo(120.0, 0.001)));
    }

    @Test
    void transactionsBeforeTheWindowShiftTheEntireWindowUpwards() throws Exception {
        UUID accountId = api.createAccount(alice, "Old account", "100.00");
        // This income is 60 days ago — outside a 5-day window.
        String longAgo = LocalDate.now().minusDays(60).toString();
        api.createTransaction(alice, accountId, "INCOME", "50.00", null, longAgo);

        mockMvc.perform(get(history(alice, accountId, 5))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.points", hasSize(5)))
                // All 5 days should be 150 — the old income is baked into the starting balance.
                .andExpect(jsonPath("$.points[0].balance").value(closeTo(150.0, 0.001)))
                .andExpect(jsonPath("$.points[4].balance").value(closeTo(150.0, 0.001)));
    }

    @Test
    void anotherUserCannotReadTheBalanceHistory() throws Exception {
        UUID aliceAccount = api.createAccount(alice, "Private", "0.00");

        mockMvc.perform(get(history(bob, aliceAccount, 7))
                        .header(HttpHeaders.AUTHORIZATION, bob.authorization()))
                .andExpect(status().isNotFound());
    }

    @Test
    void daysIsClampedToNinetyWhenCallerPassesALargerValue() throws Exception {
        UUID accountId = api.createAccount(alice, "Clamp test", "0.00");

        mockMvc.perform(get(history(alice, accountId, 200))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.points", hasSize(90)));
    }

    @Test
    void reversedTransactionsDoNotAffectTheBalance() throws Exception {
        UUID accountId = api.createAccount(alice, "With reversal", "100.00");
        String today = LocalDate.now().toString();
        UUID txId = api.createTransaction(alice, accountId, "INCOME", "75.00", null, today);
        // Reverse the transaction immediately.
        mockMvc.perform(
                org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/v1/transactions/" + txId)
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().is2xxSuccessful());

        mockMvc.perform(get(history(alice, accountId, 1))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isOk())
                // Reversed income is excluded, so balance stays at opening balance.
                .andExpect(jsonPath("$.points[0].balance").value(closeTo(100.0, 0.001)));
    }
}
