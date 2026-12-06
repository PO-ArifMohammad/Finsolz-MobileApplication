import { useCallback } from "react";
import { useITRStore } from "@/modules/itr/store/itrStore";

interface UseItrFilingHandlersProps {
  markUserEdited: () => void;
  markCategorySelected: () => void;
}

export function useItrFilingHandlers({
  markUserEdited,
  markCategorySelected,
}: UseItrFilingHandlersProps) {
  const setCategory = useITRStore((state) => state.setCategory);
  const setPersonalInfo = useITRStore((state) => state.setPersonalInfo);
  const selectRefundBank = useITRStore((state) => state.selectRefundBank);
  const addBankAccount = useITRStore((state) => state.addBankAccount);
  const updateBankAccount = useITRStore((state) => state.updateBankAccount);
  const setPriorItrNotice = useITRStore((state) => state.setPriorItrNotice);
  const importPriorItrData = useITRStore((state) => state.importPriorItrData);
  const setIncomeSalary = useITRStore((state) => state.setIncomeSalary);
  const setIncomeHouseProperty = useITRStore((state) => state.setIncomeHouseProperty);
  const setIncomeBusiness = useITRStore((state) => state.setIncomeBusiness);
  const setIncomeCapitalGains = useITRStore((state) => state.setIncomeCapitalGains);
  const setIncomeOtherSources = useITRStore((state) => state.setIncomeOtherSources);
  const updateDocument = useITRStore((state) => state.updateDocument);

  const handleSelectCategory = useCallback(
    (category: Parameters<typeof setCategory>[0]) => {
      markCategorySelected();
      setCategory(category);
    },
    [markCategorySelected, setCategory]
  );

  const handleUpdatePersonalInfo = useCallback(
    (info: Parameters<typeof setPersonalInfo>[0]) => {
      markUserEdited();
      setPersonalInfo(info);
    },
    [markUserEdited, setPersonalInfo]
  );

  const handleSelectRefundBank = useCallback(
    (bank: Parameters<typeof selectRefundBank>[0]) => {
      markUserEdited();
      selectRefundBank(bank);
    },
    [markUserEdited, selectRefundBank]
  );

  const handleAddBankAccount = useCallback(
    (account: Parameters<typeof addBankAccount>[0]) => {
      markUserEdited();
      addBankAccount(account);
    },
    [markUserEdited, addBankAccount]
  );

  const handleUpdateBankAccount = useCallback(
    (account: Parameters<typeof updateBankAccount>[0]) => {
      markUserEdited();
      updateBankAccount(account);
    },
    [markUserEdited, updateBankAccount]
  );

  const handleUpdatePriorItrNotice = useCallback(
    (notice: Parameters<typeof setPriorItrNotice>[0]) => {
      markUserEdited();
      setPriorItrNotice(notice);
    },
    [markUserEdited, setPriorItrNotice]
  );

  const handleImportPriorItrData = useCallback(
    (data: Parameters<typeof importPriorItrData>[0]) => {
      markUserEdited();
      importPriorItrData(data);
    },
    [markUserEdited, importPriorItrData]
  );

  const handleUpdateSalary = useCallback(
    (s: Parameters<typeof setIncomeSalary>[0]) => {
      markUserEdited();
      setIncomeSalary(s);
    },
    [markUserEdited, setIncomeSalary]
  );

  const handleUpdateHouseProperty = useCallback(
    (hp: Parameters<typeof setIncomeHouseProperty>[0]) => {
      markUserEdited();
      setIncomeHouseProperty(hp);
    },
    [markUserEdited, setIncomeHouseProperty]
  );

  const handleUpdateBusiness = useCallback(
    (b: Parameters<typeof setIncomeBusiness>[0]) => {
      markUserEdited();
      setIncomeBusiness(b);
    },
    [markUserEdited, setIncomeBusiness]
  );

  const handleUpdateCapitalGains = useCallback(
    (cg: Parameters<typeof setIncomeCapitalGains>[0]) => {
      markUserEdited();
      setIncomeCapitalGains(cg);
    },
    [markUserEdited, setIncomeCapitalGains]
  );

  const handleUpdateOtherSources = useCallback(
    (os: Parameters<typeof setIncomeOtherSources>[0]) => {
      markUserEdited();
      setIncomeOtherSources(os);
    },
    [markUserEdited, setIncomeOtherSources]
  );

  const handleUpdateDocument = useCallback(
    (docId: string, fileInfo: Parameters<typeof updateDocument>[1]) => {
      markUserEdited();
      updateDocument(docId, fileInfo);
    },
    [markUserEdited, updateDocument]
  );

  return {
    handleSelectCategory,
    handleUpdatePersonalInfo,
    handleSelectRefundBank,
    handleAddBankAccount,
    handleUpdateBankAccount,
    handleUpdatePriorItrNotice,
    handleImportPriorItrData,
    handleUpdateSalary,
    handleUpdateHouseProperty,
    handleUpdateBusiness,
    handleUpdateCapitalGains,
    handleUpdateOtherSources,
    handleUpdateDocument,
  };
}
