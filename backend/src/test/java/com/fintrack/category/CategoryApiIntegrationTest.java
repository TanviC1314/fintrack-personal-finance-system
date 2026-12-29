package com.fintrack.category;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgresTestContainerConfig.class)
class CategoryApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;

    private TestApi api;
    private Session alice;
    private Session bob;

    @BeforeEach
    void setUp() throws Exception {
        TestUsers users = new TestUsers(mockMvc, objectMapper);
        api = new TestApi(mockMvc, objectMapper);
        alice = users.registerAndLogin("Alice");
        bob = users.registerAndLogin("Bob");
    }

    private ResultActions createBudget(Session as, UUID categoryId, String month, String amount) throws Exception {
        return mockMvc.perform(post("/api/v1/budgets")
                .header(HttpHeaders.AUTHORIZATION, as.authorization())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"categoryId":"%s","month":"%s","currency":"EUR","amount":%s}
                        """.formatted(categoryId, month, amount)));
    }

    private ResultActions create(Session as, String name) throws Exception {
        return mockMvc.perform(post("/api/v1/categories")
                .header(HttpHeaders.AUTHORIZATION, as.authorization())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "\"}"));
    }

    private UUID createdId(Session as, String name) throws Exception {
        String body = create(as, name).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(objectMapper.readTree(body).get("id").asText());
    }

    private ResultActions rename(Session as, UUID id, String name) throws Exception {
        return mockMvc.perform(put("/api/v1/categories/" + id)
                .header(HttpHeaders.AUTHORIZATION, as.authorization())
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + name + "\"}"));
    }

    private ResultActions list(Session as) throws Exception {
        return mockMvc.perform(get("/api/v1/categories").header(HttpHeaders.AUTHORIZATION, as.authorization()));
    }

    @Test
    void createReturns201WithLocation() throws Exception {
        create(alice, "Groceries")
                .andExpect(status().isCreated())
                .andExpect(header().string(HttpHeaders.LOCATION, startsWith("/api/v1/categories/")))
                .andExpect(jsonPath("$.name").value("Groceries"))
                .andExpect(jsonPath("$.id").exists());
    }

    @Test
    void namesAreTrimmedAndUniquePerUserIgnoringCase() throws Exception {
        createdId(alice, "  Food ");

        create(alice, "FOOD").andExpect(status().isConflict());
        create(bob, "Food").andExpect(status().isCreated());
        list(alice).andExpect(jsonPath("$[0].name").value("Food"));
    }

    @Test
    void blankAndOverlongNamesAreRejected() throws Exception {
        create(alice, "   ").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[?(@.field=='name')]").exists());
        create(alice, "n".repeat(51)).andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/v1/categories")
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void listIsSortedByNameAndContainsOnlyTheCallersCategories() throws Exception {
        createdId(alice, "Transport");
        createdId(alice, "Food");
        createdId(bob, "Bobs");

        list(alice)
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name").value("Food"))
                .andExpect(jsonPath("$[1].name").value("Transport"));
    }

    @Test
    void renameChangesTheNameAndConflictsAreDetected() throws Exception {
        UUID food = createdId(alice, "Food");
        createdId(alice, "Transport");

        rename(alice, food, "Eating out").andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Eating out"));
        rename(alice, food, "transport").andExpect(status().isConflict());
        rename(alice, food, "EATING OUT").andExpect(status().isOk());
    }

    @Test
    void deleteRemovesTheCategory() throws Exception {
        UUID id = createdId(alice, "Temporary");

        mockMvc.perform(delete("/api/v1/categories/" + id).header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isNoContent());

        list(alice).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void anotherUsersCategoryIsNotFoundForRenameAndDeleteAndStaysUntouched() throws Exception {
        UUID alices = createdId(alice, "Private");

        rename(bob, alices, "Hijacked").andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/categories/" + alices).header(HttpHeaders.AUTHORIZATION, bob.authorization()))
                .andExpect(status().isNotFound());

        list(alice).andExpect(jsonPath("$[0].name").value("Private"));
        assertThat(list(bob).andReturn().getResponse().getContentAsString()).isEqualTo("[]");
    }

    @Test
    void theListingSaysHowManyTransactionsAndBudgetsUseEachCategory() throws Exception {
        UUID account = api.createAccount(alice, "Current", "500.00");
        UUID food = api.categoryId(alice, "Food");
        api.createTransaction(alice, account, "EXPENSE", "12.00", "Food", "2026-03-04");
        api.createTransaction(alice, account, "EXPENSE", "8.50", "Food", "2026-03-05");
        createBudget(alice, food, "2026-03", "200.00").andExpect(status().isCreated());
        createBudget(alice, food, "2026-04", "150.00").andExpect(status().isCreated());
        api.categoryId(alice, "Unused");

        list(alice)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].name").value("Food"))
                .andExpect(jsonPath("$[0].transactionCount").value(2))
                .andExpect(jsonPath("$[0].budgetCount").value(2))
                .andExpect(jsonPath("$[1].name").value("Unused"))
                .andExpect(jsonPath("$[1].transactionCount").value(0))
                .andExpect(jsonPath("$[1].budgetCount").value(0));
    }

    @Test
    void aReversedTransactionStillCountsBecauseItStillStopsTheCategoryBeingDeleted() throws Exception {
        UUID account = api.createAccount(alice, "Current", "500.00");
        UUID spent = api.createTransaction(alice, account, "EXPENSE", "20.00", "Food", "2026-03-04");

        mockMvc.perform(delete("/api/v1/transactions/" + spent)
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isNoContent());

        list(alice).andExpect(jsonPath("$[0].transactionCount").value(1));
        mockMvc.perform(delete("/api/v1/categories/" + api.categoryId(alice, "Food"))
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isConflict());
    }

    @Test
    void theCountsCoverOnlyTheCallersOwnTransactionsAndBudgets() throws Exception {
        UUID aliceAccount = api.createAccount(alice, "Alice current", "500.00");
        UUID bobAccount = api.createAccount(bob, "Bob current", "500.00");
        api.createTransaction(alice, aliceAccount, "EXPENSE", "10.00", "Travel", "2026-03-04");
        api.createTransaction(bob, bobAccount, "EXPENSE", "99.00", "Travel", "2026-03-04");
        createBudget(bob, api.categoryId(bob, "Travel"), "2026-03", "300.00").andExpect(status().isCreated());

        list(alice)
                .andExpect(jsonPath("$[0].name").value("Travel"))
                .andExpect(jsonPath("$[0].transactionCount").value(1))
                .andExpect(jsonPath("$[0].budgetCount").value(0));
        list(bob)
                .andExpect(jsonPath("$[0].transactionCount").value(1))
                .andExpect(jsonPath("$[0].budgetCount").value(1));
    }

    @Test
    void aCategoryWithNothingPointingAtItCanStillBeDeleted() throws Exception {
        UUID account = api.createAccount(alice, "Current", "500.00");
        api.createTransaction(alice, account, "EXPENSE", "10.00", "Food", "2026-03-04");
        UUID unused = createdId(alice, "Unused");

        list(alice).andExpect(jsonPath("$[1].transactionCount").value(0));
        mockMvc.perform(delete("/api/v1/categories/" + unused)
                        .header(HttpHeaders.AUTHORIZATION, alice.authorization()))
                .andExpect(status().isNoContent());
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/categories")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/categories").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/v1/categories/" + UUID.randomUUID())).andExpect(status().isUnauthorized());
    }
}
