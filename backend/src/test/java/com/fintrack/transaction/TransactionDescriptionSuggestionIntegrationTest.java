package com.fintrack.transaction;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fintrack.support.PostgresTestContainerConfig;
import com.fintrack.support.TestApi;
import com.fintrack.support.TestUsers;
import com.fintrack.support.TestUsers.Session;
import java.util.ArrayList;
import java.util.List;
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

/**
 * GET /api/v1/transactions/descriptions offers back the wording a user has typed before. It must stay
 * inside the caller's own data: a description is something a person wrote, so suggesting one across
 * accounts would leak what another user spends money on.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestContainerConfig.class)
class TransactionDescriptionSuggestionIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;

    private TestApi api;
    private Session alice;
    private Session bob;
    private UUID aliceAccount;

    @BeforeEach
    void setUp() throws Exception {
        api = new TestApi(mockMvc, objectMapper);
        TestUsers users = new TestUsers(mockMvc, objectMapper);
        alice = users.registerAndLogin("Alice");
        bob = users.registerAndLogin("Bob");
        aliceAccount = api.createAccount(alice, "Main", "500.00");
    }

    private UUID add(Session owner, UUID account, String amount, String descriptionJson, String date)
            throws Exception {
        String json = """
                {"accountId":"%s","type":"EXPENSE","amount":%s,"categoryId":null,"description":%s,"transactionDate":"%s"}
                """.formatted(account, amount, descriptionJson, date);
        var response = api.postTransactionJson(owner, json)
                .andExpect(status().isCreated()).andReturn().getResponse();
        return UUID.fromString(objectMapper.readTree(response.getContentAsString()).get("id").asText());
    }

    private List<String> suggestions(Session as, String query) throws Exception {
        String body = mockMvc.perform(get("/api/v1/transactions/descriptions" + query)
                        .header(HttpHeaders.AUTHORIZATION, as.authorization()))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        List<String> values = new ArrayList<>();
        objectMapper.readTree(body).forEach(node -> values.add(node.asText()));
        return values;
    }

    @Test
    void listsTheCallersDescriptionsMostRecentlyUsedFirst() throws Exception {
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-01");
        add(alice, aliceAccount, "30.00", "\"Weekly groceries\"", "2025-03-05");

        assertThat(suggestions(alice, "")).containsExactly("Weekly groceries", "Morning coffee");
    }

    @Test
    void listsEachDescriptionOnceHoweverOftenItWasUsed() throws Exception {
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-01");
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-02");
        add(alice, aliceAccount, "30.00", "\"Weekly groceries\"", "2025-03-03");

        assertThat(suggestions(alice, "")).containsExactly("Weekly groceries", "Morning coffee");
    }

    @Test
    void repeatingAnOldDescriptionBringsItBackToTheFront() throws Exception {
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-01");
        add(alice, aliceAccount, "30.00", "\"Weekly groceries\"", "2025-03-05");
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-09");

        assertThat(suggestions(alice, "")).containsExactly("Morning coffee", "Weekly groceries");
    }

    @Test
    void leavesOutTransactionsWithoutADescription() throws Exception {
        add(alice, aliceAccount, "1.00", "null", "2025-03-01");
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-02");

        assertThat(suggestions(alice, "")).containsExactly("Morning coffee");
    }

    @Test
    void leavesOutAReversedTransactionsWording() throws Exception {
        UUID mistake = add(alice, aliceAccount, "4.50", "\"Typo expense\"", "2025-03-01");
        add(alice, aliceAccount, "30.00", "\"Weekly groceries\"", "2025-03-02");
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/v1/transactions/" + mistake)
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isNoContent());

        assertThat(suggestions(alice, "")).containsExactly("Weekly groceries");
    }

    @Test
    void leavesOutTheWordingATransferWroteOnItsLegs() throws Exception {
        UUID savings = api.createAccount(alice, "Savings", "0.00");
        add(alice, aliceAccount, "4.50", "\"Morning coffee\"", "2025-03-01");
        mockMvc.perform(post("/api/v1/transfers")
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization())
                        .header("Idempotency-Key", "desc-suggestion-test-1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"sourceAccountId":"%s","destinationAccountId":"%s","amount":25.00,
                                 "description":"Monthly saving","transferDate":"2025-03-10"}
                                """.formatted(aliceAccount, savings)))
                .andExpect(status().isCreated());

        assertThat(suggestions(alice, "")).containsExactly("Morning coffee");
    }

    @Test
    void neverSuggestsAnotherUsersWording() throws Exception {
        add(alice, aliceAccount, "4.50", "\"Alice private note\"", "2025-03-01");
        UUID bobAccount = api.createAccount(bob, "Bob main", "100.00");
        add(bob, bobAccount, "3.00", "\"Bob private note\"", "2025-03-02");

        assertThat(suggestions(alice, "")).containsExactly("Alice private note");
        assertThat(suggestions(bob, "")).containsExactly("Bob private note");
    }

    @Test
    void honoursTheLimitAndClampsItToTheAllowedRange() throws Exception {
        for (int day = 1; day <= 5; day++) {
            add(alice, aliceAccount, "1.00", "\"Day %d\"".formatted(day), "2025-03-0%d".formatted(day));
        }

        assertThat(suggestions(alice, "?limit=2")).containsExactly("Day 5", "Day 4");
        // Out-of-range values are brought back into range rather than refused.
        assertThat(suggestions(alice, "?limit=0")).hasSize(1);
        assertThat(suggestions(alice, "?limit=-5")).hasSize(1);
        assertThat(suggestions(alice, "?limit=1000")).hasSize(5);
    }

    @Test
    void requiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/transactions/descriptions")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/transactions/descriptions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void answersWithAnEmptyListForAUserWhoHasWrittenNothing() throws Exception {
        assertThat(suggestions(bob, "")).isEmpty();
    }
}
