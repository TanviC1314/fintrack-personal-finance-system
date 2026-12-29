package com.fintrack.category.service;

import com.fintrack.budget.repository.BudgetRepository;
import com.fintrack.category.dto.CategoryWithUsage;
import com.fintrack.category.entity.Category;
import com.fintrack.category.exception.CategoryInUseException;
import com.fintrack.category.exception.CategoryNameAlreadyExistsException;
import com.fintrack.category.repository.CategoryRepository;
import com.fintrack.common.dto.CategoryUseCount;
import com.fintrack.common.exception.ResourceNotFoundException;
import com.fintrack.transaction.repository.TransactionRepository;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final BudgetRepository budgetRepository;

    public CategoryService(CategoryRepository categoryRepository, TransactionRepository transactionRepository,
                           BudgetRepository budgetRepository) {
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.budgetRepository = budgetRepository;
    }

    @Transactional
    public Category create(UUID userId, String rawName) {
        String name = rawName.strip();
        ensureNameIsFree(userId, name);
        try {
            return categoryRepository.saveAndFlush(new Category(userId, name));
        } catch (DataIntegrityViolationException e) {
            // A concurrent request created the same name between our check and insert.
            throw new CategoryNameAlreadyExistsException(name);
        }
    }

    /**
     * The caller's categories with how many of their own transactions and budgets point at each, counted
     * in two grouped queries rather than one per category. Both counts are read for the caller's own rows
     * only, and they are exactly what {@link #delete} refuses a category for.
     */
    @Transactional(readOnly = true)
    public List<CategoryWithUsage> listWithUsage(UUID userId) {
        List<Category> categories = categoryRepository.findAllByUserIdOrderByNameAsc(userId);
        if (categories.isEmpty()) {
            return List.of();
        }
        List<UUID> ids = categories.stream().map(Category::getId).toList();
        Map<UUID, Long> transactions = countsById(transactionRepository.countByCategoryIds(userId, ids));
        Map<UUID, Long> budgets = countsById(budgetRepository.countByCategoryIds(userId, ids));
        return categories.stream()
                .map(category -> new CategoryWithUsage(category,
                        transactions.getOrDefault(category.getId(), 0L),
                        budgets.getOrDefault(category.getId(), 0L)))
                .toList();
    }

    private static Map<UUID, Long> countsById(List<CategoryUseCount> counts) {
        return counts.stream().collect(Collectors.toMap(CategoryUseCount::categoryId, CategoryUseCount::total));
    }

    /** Returns the caller's category, or reports it as not found if it is missing or someone else's. */
    @Transactional(readOnly = true)
    public Category getOwned(UUID userId, UUID categoryId) {
        return categoryRepository.findByIdAndUserId(categoryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));
    }

    @Transactional
    public Category rename(UUID userId, UUID categoryId, String rawName) {
        Category category = getOwned(userId, categoryId);
        String name = rawName.strip();
        // Changing only the letter case of its own name is not a conflict.
        if (!name.equalsIgnoreCase(category.getName())) {
            ensureNameIsFree(userId, name);
        }
        category.rename(name);
        try {
            return categoryRepository.saveAndFlush(category);
        } catch (DataIntegrityViolationException e) {
            throw new CategoryNameAlreadyExistsException(name);
        }
    }

    @Transactional
    public void delete(UUID userId, UUID categoryId) {
        Category category = getOwned(userId, categoryId);
        // Deleting a category that history points at would either orphan or silently re-label that history.
        if (transactionRepository.existsByCategoryId(categoryId) || budgetRepository.existsByCategoryId(categoryId)) {
            throw new CategoryInUseException();
        }
        categoryRepository.delete(category);
        categoryRepository.flush();
    }

    private void ensureNameIsFree(UUID userId, String name) {
        if (categoryRepository.existsByUserIdAndNameIgnoreCase(userId, name)) {
            throw new CategoryNameAlreadyExistsException(name);
        }
    }
}
