package com.fintrack.transaction;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fintrack.support.PostgresTestContainerConfig;
import com.fintrack.support.TestApi;
import com.fintrack.support.TestUsers;
import com.fintrack.support.TestUsers.Session;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/**
 * GET /api/v1/transactions/summary: totals for everything a search matches, not only the page shown.
 *
 * <p>Fixture for Alice (both accounts in EUR):
 * <pre>
 *   salary   INCOME  1000.00  A  Salary     2025-01-05
 *   grocery  EXPENSE   50.00  A  Food       2025-01-10
 *   bus      EXPENSE   20.00  A  Transport  2025-02-01
 *   lunch    EXPENSE   30.00  B  Food       2025-02-15
 * </pre>
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestContainerConfig.class)
class TransactionSummaryIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;

    private TestApi api;
    private Session alice;
    private Session bob;
    private UUID accountA;
    private UUID accountB;
    private UUID grocery;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mockMvc, objectMapper);
        TestUsers users = new TestUsers(mockMvc, objectMapper);
        alice = users.registerAndLogin("Alice");
        bob = users.registerAndLogin("Bob");
        accountA = api.createAccount(alice, "A", "0");
        accountB = api.createAccount(alice, "B", "100.00");
        api.createTransaction(alice, accountA, "INCOME", "1000.00", "Salary", "2025-01-05");
        grocery = api.createTransaction(alice, accountA, "EXPENSE", "50.00", "Food", "2025-01-10");
        api.createTransaction(alice, accountA, "EXPENSE", "20.00", "Transport", "2025-02-01");
        api.createTransaction(alice, accountB, "EXPENSE", "30.00", "Food", "2025-02-15");
    }

    private ResultActions summary(Session as, String query) throws Exception {
        return mockMvc.perform(get("/api/v1/transactions/summary" + query)
                .header(HttpHeaders.AUTHORIZATION, as.authorization()));
    }

    @Test
    void totalsCoverEveryMatchingTransaction() throws Exception {
        summary(alice, "")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(4))
                .andExpect(jsonPath("$.totals.length()").value(1))
                .andExpect(jsonPath("$.totals[0].currency").value("EUR"))
                .andExpect(jsonPath("$.totals[0].count").value(4))
                .andExpect(jsonPath("$.totals[0].moneyIn").value(1000.00))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(100.00))
                .andExpect(jsonPath("$.totals[0].net").value(900.00));
    }

    @Test
    void totalsHonourTheAmountBounds() throws Exception {
        // 20.00 and 30.00 are in range; 50.00 and the 1000.00 income are not.
        summary(alice, "?minAmount=20&maxAmount=30")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.totals[0].moneyIn").value(0))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(50.00))
                .andExpect(jsonPath("$.totals[0].net").value(-50.00));
    }

    @Test
    void totalsFollowTheSameFiltersAsTheList() throws Exception {
        summary(alice, "?accountId=" + accountA + "&type=EXPENSE")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.totals[0].moneyIn").value(0.00))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(70.00))
                .andExpect(jsonPath("$.totals[0].net").value(-70.00));

        summary(alice, "?from=2025-02-01&to=2025-02-28")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(2))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(50.00));

        summary(alice, "?q=nothing-matches-this")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0))
                .andExpect(jsonPath("$.totals.length()").value(0));
    }

    @Test
    void reversedTransactionsAreLeftOutUnlessAskedFor() throws Exception {
        mockMvc.perform(delete("/api/v1/transactions/" + grocery).header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isNoContent());

        summary(alice, "")
                .andExpect(jsonPath("$.count").value(3))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(50.00))
                .andExpect(jsonPath("$.totals[0].net").value(950.00));

        summary(alice, "?includeReversed=true")
                .andExpect(jsonPath("$.count").value(4))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(100.00));
    }

    @Test
    void transferLegsCountAsMoneyInAndMoneyOut() throws Exception {
        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization())
                        .header("Idempotency-Key", UUID.randomUUID().toString())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sourceAccountId":"%s","destinationAccountId":"%s","amount":25.00,
                                 "description":"moving","transferDate":"2025-02-20"}
                                """.formatted(accountA, accountB)))
                .andExpect(status().isCreated());

        // The two legs net to nothing, so only the counts and the gross totals change.
        summary(alice, "")
                .andExpect(jsonPath("$.count").value(6))
                .andExpect(jsonPath("$.totals[0].moneyIn").value(1025.00))
                .andExpect(jsonPath("$.totals[0].moneyOut").value(125.00))
                .andExpect(jsonPath("$.totals[0].net").value(900.00));
    }

    @Test
    void currenciesAreTotalledApart() throws Exception {
        String body = mockMvc.perform(post("/api/v1/accounts")
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Sterling","type":"SAVINGS","currency":"GBP","openingBalance":0}
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        UUID sterling = UUID.fromString(objectMapper.readTree(body).get("id").asText());
        api.createTransaction(alice, sterling, "INCOME", "200.00", "Salary", "2025-01-20");

        summary(alice, "")
                .andExpect(jsonPath("$.count").value(5))
                .andExpect(jsonPath("$.totals.length()").value(2))
                .andExpect(jsonPath("$.totals[0].currency").value("EUR"))
                .andExpect(jsonPath("$.totals[0].net").value(900.00))
                .andExpect(jsonPath("$.totals[1].currency").value("GBP"))
                .andExpect(jsonPath("$.totals[1].moneyIn").value(200.00))
                .andExpect(jsonPath("$.totals[1].net").value(200.00));
    }

    @Test
    void oneUserNeverSeesAnotherUsersMoney() throws Exception {
        UUID bobsAccount = api.createAccount(bob, "Bobs", "0");
        api.createTransaction(bob, bobsAccount, "INCOME", "7.00", "Salary", "2025-01-07");

        summary(bob, "")
                .andExpect(jsonPath("$.count").value(1))
                .andExpect(jsonPath("$.totals[0].moneyIn").value(7.00));

        // Filtering by someone else's account must not reach their rows.
        summary(bob, "?accountId=" + accountA)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0))
                .andExpect(jsonPath("$.totals.length()").value(0));
    }

    @Test
    void theEndpointRequiresAToken() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/summary")).andExpect(status().isUnauthorized());
    }

    @Test
    void anImpossibleDateRangeIsRejected() throws Exception {
        summary(alice, "?from=2025-03-01&to=2025-01-01").andExpect(status().isBadRequest());
    }

    @Test
    void anAccountWithNoMatchingTransactionsTotalsToNothing() throws Exception {
        summary(alice, "?accountId=" + accountB + "&type=INCOME")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0))
                .andExpect(jsonPath("$.totals.length()").value(0));
    }
}
