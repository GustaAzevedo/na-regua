package com.naregua;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

/** The build fails when someone crosses a boundary. */
@AnalyzeClasses(packages = "com.naregua", importOptions = ImportOption.DoNotIncludeTests.class)
class ArchitectureTest {

    @ArchTest
    static final ArchRule domainIsPlainJava = classes().that().resideInAPackage("..domain..")
            .should().onlyDependOnClassesThat().resideInAnyPackage("java..", "com.naregua.shared", "..domain..");

    @ArchTest
    static final ArchRule applicationKnowsNoFramework = noClasses().that().resideInAPackage("..application..")
            .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "java.sql..", "..adapter..");

    @ArchTest
    static final ArchRule identityStandsAlone = noClasses().that().resideInAPackage("..identity..")
            .should().dependOnClassesThat().resideInAnyPackage("..shop..", "..booking..");

    @ArchTest
    static final ArchRule shopKnowsNoOtherContext = noClasses().that().resideInAPackage("..shop..")
            .should().dependOnClassesThat().resideInAnyPackage("..identity..", "..booking..");

    @ArchTest
    static final ArchRule bookingReachesShopOnlyThroughItsTranslator = noClasses()
            .that().resideInAPackage("..booking..").and().doNotHaveSimpleName("ShopContextCatalog")
            .should().dependOnClassesThat().resideInAnyPackage("..shop..", "..identity..");
}
