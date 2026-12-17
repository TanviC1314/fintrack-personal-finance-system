package com.fintrack.transaction.repository;

import com.fintrack.transaction.entity.TransactionType;
import java.math.BigDecimal;

/** One row of the filtered aggregate: how many transactions of one type an account currency holds, and their total. */
public record CurrencyTypeTotal(String currency, TransactionType type, long count, BigDecimal total) {
}
