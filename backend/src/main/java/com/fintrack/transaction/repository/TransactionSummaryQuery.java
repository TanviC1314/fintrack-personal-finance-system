package com.fintrack.transaction.repository;

import com.fintrack.transaction.dto.TransactionFilter;
import com.fintrack.transaction.entity.Transaction;
import com.fintrack.transaction.entity.TransactionType;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Totals the transactions a search selects, in SQL, grouped by the account's currency and the transaction
 * type. It reuses {@link TransactionSpecifications} so the totals always cover exactly the rows the same
 * filters list, the owner condition included. Amounts stay {@code numeric}, so nothing is rounded on the way.
 */
@Component
public class TransactionSummaryQuery {

    private final EntityManager entityManager;

    public TransactionSummaryQuery(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public List<CurrencyTypeTotal> totals(UUID userId, TransactionFilter filter) {
        CriteriaBuilder builder = entityManager.getCriteriaBuilder();
        CriteriaQuery<Tuple> query = builder.createTupleQuery();
        Root<Transaction> root = query.from(Transaction.class);
        Predicate predicate = TransactionSpecifications.matching(userId, filter).toPredicate(root, query, builder);

        Path<String> currency = root.get("account").get("currency");
        Path<TransactionType> type = root.get("type");
        query.multiselect(currency, type, builder.count(root), builder.sum(root.<BigDecimal>get("amount")));
        if (predicate != null) {
            query.where(predicate);
        }
        query.groupBy(currency, type);

        return entityManager.createQuery(query).getResultList().stream()
                .map(row -> new CurrencyTypeTotal(
                        row.get(0, String.class),
                        row.get(1, TransactionType.class),
                        row.get(2, Long.class),
                        row.get(3, BigDecimal.class)))
                .toList();
    }
}
