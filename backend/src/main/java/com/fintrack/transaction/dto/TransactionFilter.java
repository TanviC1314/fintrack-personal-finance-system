package com.fintrack.transaction.dto;

import com.fintrack.transaction.entity.TransactionType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Optional search criteria; a null field means "do not filter on this".
 *
 * @param categoryId      only transactions in this category
 * @param uncategorized   when true, only transactions with no category
 * @param from            earliest transaction date, inclusive
 * @param to              latest transaction date, inclusive
 * @param includeReversed reversed transactions are hidden unless this is true
 * @param text            case-insensitive text the description must contain; blank means no text filter
 * @param minAmount       smallest amount, inclusive; compared against the exact stored decimal
 * @param maxAmount       largest amount, inclusive; compared against the exact stored decimal
 */
public record TransactionFilter(
        UUID accountId,
        TransactionType type,
        UUID categoryId,
        boolean uncategorized,
        LocalDate from,
        LocalDate to,
        boolean includeReversed,
        String text,
        BigDecimal minAmount,
        BigDecimal maxAmount) {
}
