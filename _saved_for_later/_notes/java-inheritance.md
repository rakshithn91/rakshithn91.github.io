---
title: "Inheritance in Java — Notes with Examples"
subject: "Object Oriented Programming with Java"
order: 1
description: "Types of inheritance, the extends keyword, super, method overriding and exam points."
tags: [Java, OOP, Inheritance]
---

## What is inheritance?

Inheritance lets one class (the **subclass** or child) reuse the fields and methods of another class (the **superclass** or parent). The child can add new members or change inherited behaviour. In Java it is written with the `extends` keyword.

It models an **"is-a"** relationship: a `Car` *is a* `Vehicle`, so `Car` can extend `Vehicle`.

```java
class Vehicle {
    String brand = "Generic";
    void start() {
        System.out.println("Vehicle starting");
    }
}

class Car extends Vehicle {
    int doors = 4;
    void honk() {
        System.out.println("Beep!");
    }
}

public class Main {
    public static void main(String[] args) {
        Car c = new Car();
        c.start();                    // inherited from Vehicle
        c.honk();                     // defined in Car
        System.out.println(c.brand);  // inherited field
    }
}
```

## Types of inheritance in Java

| Type | Meaning | Supported with classes? |
|---|---|---|
| Single | B extends A | Yes |
| Multilevel | C extends B, B extends A | Yes |
| Hierarchical | B and C both extend A | Yes |
| Multiple | C extends A and B | **No** (use interfaces) |
| Hybrid | Mix of the above | Only through interfaces |

> **Why no multiple inheritance with classes?** If two parents had the same method, the child would not know which one to use (the "diamond problem"). Java avoids this by allowing a class to extend only one class, while it may implement many interfaces.

## The `super` keyword

`super` refers to the parent class. It has three uses:

1. `super.method()` calls the parent's version of a method.
2. `super.field` accesses a parent field hidden by a child field.
3. `super(...)` calls the parent constructor. It must be the **first statement** in the child constructor.

```java
class Person {
    String name;
    Person(String name) { this.name = name; }
}

class Student extends Person {
    int usn;
    Student(String name, int usn) {
        super(name);      // calls Person(String)
        this.usn = usn;
    }
}
```

## Method overriding

When a child class defines a method with the **same name, parameters and return type** as the parent, it *overrides* it. The version that runs depends on the actual object type at run time. This is **run-time polymorphism**.

```java
class Shape {
    double area() { return 0; }
}

class Circle extends Shape {
    double r;
    Circle(double r) { this.r = r; }
    @Override
    double area() { return Math.PI * r * r; }
}

Shape s = new Circle(2);
System.out.println(s.area());   // 12.566... (Circle's version runs)
```

Rules to remember:
- The access level can't be more restrictive than the parent's (a `public` method can't become `private`).
- `final` methods can't be overridden, and `static` methods are hidden, not overridden.
- Use `@Override` so the compiler catches spelling mistakes.

## Quick exam points

- `extends` is for class inheritance, and `implements` is for interfaces.
- Every class in Java implicitly extends `java.lang.Object`.
- Constructors are **not** inherited, but the parent constructor always runs first.
- `private` members are not accessible directly in the child.
- A `final` class (e.g. `String`) can't be extended.
