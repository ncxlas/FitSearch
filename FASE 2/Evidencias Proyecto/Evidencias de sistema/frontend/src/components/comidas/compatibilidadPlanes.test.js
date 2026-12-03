import { describe, expect, test } from 'vitest';
import {
  comparar, consejo, mejorCompatible, perfilDeReparto, planComidasEnUso, planesDeMacros, repartoDePlanComidas, textoDiferencias as diferencias,
} from './compatibilidadPlanes.js';

// Compatibilidad entre el plan de comidas y el plan de macronutrientes (pedido del 03-12-2026).
const reparto = (proteinas, carbohidratos, grasas) => ({ proteinas, carbohidratos, grasas });
// Entre el número y el % va un espacio que no se corta; las pruebas lo leen como espacio normal.
const textoDiferencias = (...args) => diferencias(...args).replace(/\u00a0/g, ' ');
const dia = (dia, proteinasG, carbohidratosG, grasasG) => ({ dia, totales: { calorias: 0, proteinasG, carbohidratosG, grasasG } });

describe('reparto de un plan de comidas', () => {
  test('sale de las calorías de cada macronutriente (4, 4 y 9 kcal por gramo) y suma 100', () => {
    // 60 g de proteína (240 kcal), 220 g de carbohidratos (880 kcal) y 50 g de grasas (450 kcal).
    expect(repartoDePlanComidas({ dias: [dia(0, 60, 220, 50)] })).toEqual(reparto(15, 56, 29));
  });

  test('un plan semanal junta todos sus días; sin alimentos con valores no hay reparto', () => {
    expect(repartoDePlanComidas({ dias: [dia(1, 100, 0, 0), dia(2, 0, 100, 0), dia(3, 0, 0, 0)] })).toEqual(reparto(50, 50, 0));
    expect(repartoDePlanComidas({ dias: [dia(0, 0, 0, 0)] })).toBeNull();
    expect(repartoDePlanComidas(null)).toBeNull();
  });
});

describe('cómo es un reparto', () => {
  test('marca lo alto y los carbohidratos bajos; si no, es equilibrado', () => {
    expect(perfilDeReparto(reparto(25, 50, 25))).toEqual(['Equilibrado']);
    expect(perfilDeReparto(reparto(15, 56, 29))).toEqual(['Alto en carbohidratos']);
    expect(perfilDeReparto(reparto(43, 28, 29))).toEqual(['Alto en proteína', 'Bajo en carbohidratos']);
    expect(perfilDeReparto(reparto(20, 40, 40))).toEqual(['Alto en grasas']);
    expect(perfilDeReparto({ proteinas: null, carbohidratos: 50, grasas: 30 })).toEqual([]);
  });
});

describe('comparar planes', () => {
  test('compatible hasta 5 puntos de diferencia, casi compatible hasta 10 y, si no, no coincide', () => {
    expect(comparar(reparto(20, 50, 30), reparto(25, 45, 30))).toMatchObject({ estado: 'compatible', mayor: 5 });
    expect(comparar(reparto(19, 51, 30), reparto(25, 45, 30))).toMatchObject({ estado: 'parecido', mayor: 6 });
    expect(comparar(reparto(15, 56, 29), reparto(40, 30, 30))).toMatchObject({ estado: 'distinto', diferencias: { proteinas: -25, carbohidratos: 26, grasas: -1 } });
    expect(comparar(reparto(15, 56, 29), { proteinas: null, carbohidratos: 55, grasas: 30 })).toBeNull();
  });

  test('explica las diferencias de la mayor a la menor y da un consejo para la mayor', () => {
    const comidas = reparto(15, 56, 29);
    const macros = reparto(40, 30, 30);
    expect(textoDiferencias(comidas, macros)).toBe('más carbohidratos (56 % frente a 30 %) y menos proteína (15 % frente a 40 %)');
    expect(textoDiferencias(comidas, macros, { max: 1 })).toBe('más carbohidratos (56 % frente a 30 %)');
    expect(textoDiferencias(reparto(24, 65, 11), reparto(17, 53, 30), { conNumeros: false })).toBe('menos grasas, más carbohidratos y más proteína');
    expect(consejo(comparar(comidas, macros))).toBe('baja las porciones de pan, arroz, pasta o papas');
    expect(consejo(comparar(reparto(15, 55, 30), reparto(30, 45, 25)))).toBe('suma alimentos con proteína, como pollo, pescado, huevo, legumbres o yogur');
    expect(consejo(comparar(macros, macros))).toBeNull();
  });
});

describe('planes de la persona', () => {
  const DATOS = {
    plan: { tipo: 'personalizado' },
    recomendado: { porcentajes: reparto(15, 55, 30) },
    personalizados: [
      { id: 4, nombre: 'Definición', porcentajes: reparto(40, 30, 30), enUso: true },
      { id: 5, nombre: 'Carbos', porcentajes: reparto(15, 56, 29), enUso: false },
    ],
  };

  test('el de la meta y los personalizados, con cuál está en uso; sin la forma esperada, ninguno', () => {
    expect(planesDeMacros(DATOS).map(({ clave, nombre, titulo, enUso }) => [clave, nombre, titulo, enUso])).toEqual([
      ['meta', 'el plan según tu meta', 'Según tu meta', false],
      [4, '«Definición»', '«Definición»', true],
      [5, '«Carbos»', '«Carbos»', false],
    ]);
    expect(planesDeMacros({ registro: {} })).toEqual([]);
  });

  test('el compatible que mejor encaja es el de menor diferencia', () => {
    const candidatos = planesDeMacros(DATOS).filter(({ enUso }) => !enUso);
    expect(mejorCompatible(reparto(15, 56, 29), candidatos).clave).toBe(5);
    expect(mejorCompatible(reparto(15, 55, 30), candidatos).clave).toBe('meta');
    expect(mejorCompatible(reparto(43, 28, 29), candidatos)).toBeNull();
  });

  test('el plan de comidas en uso con su reparto', () => {
    const planes = [{ id: 1, nombre: 'Libre', enUso: false, dias: [dia(0, 10, 10, 10)] }, { id: 2, nombre: 'Base', enUso: true, dias: [dia(0, 60, 220, 50)] }];
    expect(planComidasEnUso({ planes })).toEqual({ id: 2, nombre: 'Base', reparto: reparto(15, 56, 29) });
    expect(planComidasEnUso({ planes: [planes[0]] })).toBeNull();
    expect(planComidasEnUso({ plan: {} })).toBeNull();
  });
});
