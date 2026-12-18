---
title: "Java Program: Abstract Class Shape with Run-time Polymorphism"
subject: "Java Lab"
order: 1
description: "Abstract class Shape with Circle, Rectangle and Triangle subclasses — code, output and viva questions."
tags: [Java, Abstract Class, Polymorphism, Lab]
---

## Aim

Write a Java program that creates an abstract class `Shape` with abstract methods `area()` and `perimeter()`. Create subclasses `Circle`, `Rectangle` and `Triangle` that implement them. Show run-time polymorphism using an array of `Shape` references.

## Program

```java
abstract class Shape {
    abstract double area();
    abstract double perimeter();

    void display() {
        System.out.printf("%-10s Area = %8.2f   Perimeter = %8.2f%n",
                getClass().getSimpleName(), area(), perimeter());
    }
}

class Circle extends Shape {
    private double r;
    Circle(double r) { this.r = r; }
    double area()      { return Math.PI * r * r; }
    double perimeter() { return 2 * Math.PI * r; }
}

class Rectangle extends Shape {
    private double l, b;
    Rectangle(double l, double b) { this.l = l; this.b = b; }
    double area()      { return l * b; }
    double perimeter() { return 2 * (l + b); }
}

class Triangle extends Shape {
    private double a, b, c;
    Triangle(double a, double b, double c) { this.a = a; this.b = b; this.c = c; }
    double area() {
        double s = (a + b + c) / 2;          // Heron's formula
        return Math.sqrt(s * (s - a) * (s - b) * (s - c));
    }
    double perimeter() { return a + b + c; }
}

public class ShapeDemo {
    public static void main(String[] args) {
        Shape[] shapes = {
            new Circle(5),
            new Rectangle(4, 6),
            new Triangle(3, 4, 5)
        };
        for (Shape s : shapes) {
            s.display();   // the correct area()/perimeter() is chosen at run time
        }
    }
}
```

## Sample output

```
Circle     Area =    78.54   Perimeter =    31.42
Rectangle  Area =    24.00   Perimeter =    20.00
Triangle   Area =     6.00   Perimeter =    12.00
```

## How it works

- `Shape` is **abstract**, so you can't write `new Shape()`. It only defines what every shape must provide.
- Each subclass **overrides** `area()` and `perimeter()` with its own formula.
- The array holds `Shape` references, but each element points to a different subclass object. When `display()` calls `area()`, Java picks the method of the **actual object** at run time. This is dynamic method dispatch.

## Viva questions

1. **Can an abstract class have a constructor?** Yes. It runs when a subclass object is created.
2. **Can an abstract class have non-abstract methods?** Yes. `display()` here is a concrete method.
3. **What is the difference between an abstract class and an interface?** An abstract class can have state (fields) and constructors, and a class can extend only one. An interface defines a contract, and a class can implement many.
4. **What is dynamic method dispatch?** Choosing which overridden method to run based on the object type at run time, not the reference type.
5. **What happens if a subclass doesn't implement all abstract methods?** The subclass must itself be declared `abstract`.
