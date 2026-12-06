import React, { useState } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCompanyRegistrationStore } from '../../store/companyRegistrationSlice';
import type { CompanyCategory, CompanySubCategory } from '../../types/company.types';
import { isOpcCompanyType } from '../../validation/companySchema';
import {
  isClassificationApplicable,
  getAvailableCategoriesForType,
  getAvailableSubCategoriesForType,
} from '../../validation/classificationRules';
import { CompanySectionCard } from '../CompanySectionCard/CompanySectionCard';
import { GstFilingSelectModal } from '@/modules/gst/gst-filing/components/GstFilingPeriodStep/GstFilingSelectModal';
import { dismissKeyboardThen } from '@/shared/components/KeyboardAwareFormLayout';
import { styles } from './StepClassification.styles';

export const StepClassification: React.FC = () => {
  const company = useCompanyRegistrationStore((state) => state.draft.company);
  const updateDetails = useCompanyRegistrationStore((state) => state.updateCompanyDetails);
  const fieldErrors = useCompanyRegistrationStore((state) => state.fieldErrors);
  const clearFieldError = useCompanyRegistrationStore((state) => state.clearFieldError);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSubCategoryModal, setShowSubCategoryModal] = useState(false);

  // If classifications do not apply to this entity type (e.g., LLP), do not render
  if (!isClassificationApplicable(company.companyType)) {
    return null;
  }

  const isOpc = isOpcCompanyType(company.companyType);

  const categories = getAvailableCategoriesForType(company.companyType);
  const subCategories = getAvailableSubCategoriesForType(company.companyType);

  // Standard category selection for Dropdown (Pvt Ltd, NGO, etc.)
  const handleCategorySelect = (cat: CompanyCategory) => {
    updateDetails({ companyCategory: cat });
    clearFieldError('companyCategory');
    const validSubs = getAvailableSubCategoriesForType(company.companyType);
    if (company.companySubCategory && !validSubs.includes(company.companySubCategory)) {
      updateDetails({ companyCategory: cat, companySubCategory: validSubs[0] });
    }
  };

  // OPC Category toggle (tap to select, tap again to deselect)
  const handleOpcCategoryToggle = (cat: CompanyCategory) => {
    if (company.companyCategory === cat) {
      updateDetails({ companyCategory: '' as any });
    } else {
      updateDetails({ companyCategory: cat });
      clearFieldError('companyCategory');
    }
  };

  // OPC Sub-Category toggle (tap to select, tap again to deselect)
  const handleOpcSubCategoryToggle = (subCat: CompanySubCategory) => {
    if (company.companySubCategory === subCat) {
      updateDetails({ companySubCategory: '' as any });
    } else {
      updateDetails({ companySubCategory: subCat });
      clearFieldError('companySubCategory');
    }
  };

  // Render selection-card UI for OPC (toggle)
  const renderCardOptions = () => (
    <>
      {/* Category of Company */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Category of Company *</Text>
        <View style={styles.optionList}>
          {categories.map((cat) => {
            const selected = company.companyCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.optionChip, selected && styles.optionChipSelected]}
                onPress={() => handleOpcCategoryToggle(cat)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>{cat}</Text>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={18}
                  color={selected ? '#FF8A00' : '#CBD5E1'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
        {!!fieldErrors.companyCategory && <Text style={styles.errorText}>{fieldErrors.companyCategory}</Text>}
      </View>

      {/* Sub-Category of Company */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Sub-Category of Company *</Text>
        <View style={styles.optionList}>
          {subCategories.map((subCat) => {
            const selected = company.companySubCategory === subCat;
            return (
              <TouchableOpacity
                key={subCat}
                style={[styles.optionChip, selected && styles.optionChipSelected]}
                onPress={() => handleOpcSubCategoryToggle(subCat)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>{subCat}</Text>
                <Ionicons
                  name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                  size={18}
                  color={selected ? '#FF8A00' : '#CBD5E1'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
        {!!fieldErrors.companySubCategory && <Text style={styles.errorText}>{fieldErrors.companySubCategory}</Text>}
      </View>
    </>
  );

  // Render GST Filing-style dropdowns for applicable company types (e.g. Pvt Ltd, NGO, Public Ltd)
  const renderDropdowns = () => (
    <>
      {/* Category of Company Dropdown */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Category of Company *</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => dismissKeyboardThen(() => setShowCategoryModal(true))}
          style={[styles.selectInput, !!fieldErrors.companyCategory && styles.inputError]}
          accessibilityRole="combobox"
          accessibilityLabel="Category of Company"
        >
          <Text
            style={[styles.selectText, !company.companyCategory && styles.placeholderText]}
            numberOfLines={1}
          >
            {company.companyCategory || 'Select Category of Company'}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#64748B" />
        </TouchableOpacity>
        {!!fieldErrors.companyCategory && (
          <Text style={styles.errorText}>{fieldErrors.companyCategory}</Text>
        )}
      </View>

      {/* Sub-Category of Company Dropdown */}
      <View style={styles.fieldGroup}>
        <Text style={styles.label}>Sub-Category of Company *</Text>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => dismissKeyboardThen(() => setShowSubCategoryModal(true))}
          style={[styles.selectInput, !!fieldErrors.companySubCategory && styles.inputError]}
          accessibilityRole="combobox"
          accessibilityLabel="Sub-Category of Company"
        >
          <Text
            style={[styles.selectText, !company.companySubCategory && styles.placeholderText]}
            numberOfLines={1}
          >
            {company.companySubCategory || 'Select Sub-Category of Company'}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#64748B" />
        </TouchableOpacity>
        {!!fieldErrors.companySubCategory && (
          <Text style={styles.errorText}>{fieldErrors.companySubCategory}</Text>
        )}
      </View>

      <GstFilingSelectModal
        visible={showCategoryModal}
        title="Select Category of Company"
        data={categories}
        selectedValue={company.companyCategory}
        onSelect={(item) => {
          handleCategorySelect(item as CompanyCategory);
          setShowCategoryModal(false);
        }}
        onClose={() => setShowCategoryModal(false)}
      />

      <GstFilingSelectModal
        visible={showSubCategoryModal}
        title="Select Sub-Category of Company"
        data={subCategories}
        selectedValue={company.companySubCategory}
        onSelect={(item) => {
          updateDetails({ companySubCategory: item as CompanySubCategory });
          clearFieldError('companySubCategory');
          setShowSubCategoryModal(false);
        }}
        onClose={() => setShowSubCategoryModal(false)}
      />
    </>
  );

  return (
    <CompanySectionCard
      iconName="layers-outline"
      title="Company Classification"
      description="Specify MCA statutory classification details for incorporation filing."
    >
      {isOpc ? renderCardOptions() : renderDropdowns()}

      <View style={styles.infoCard}>
        <Ionicons name="information-circle-outline" size={18} color="#0369A1" style={styles.infoIcon} />
        <Text style={styles.infoText}>Standard commercial startups default to Indian Non-Government Company limited by shares.</Text>
      </View>
    </CompanySectionCard>
  );
};

export default StepClassification;
