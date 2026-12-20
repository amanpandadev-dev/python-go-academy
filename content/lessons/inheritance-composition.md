Reusing code between types can be done in two ways. **Inheritance** says "a Dog *is an* Animal" and passes behaviour down from a parent class. **Composition** says "a Car *has an* Engine" and builds a type out of other types. Most modern advice is to prefer composition, and Go supports only composition.

::: python
## Inheritance

A subclass gets every attribute and method of its parent and can **override** any of them. `super()` calls the parent's version.

```python
class Animal:
    def __init__(self, name):
        self.name = name

    def speak(self):
        return "..."

    def describe(self):
        return f"{self.name} says {self.speak()}"

class Dog(Animal):
    def __init__(self, name, breed):
        super().__init__(name)          # let the parent set name
        self.breed = breed

    def speak(self):                    # override
        return "Woof"

class Cat(Animal):
    def speak(self):
        return "Meow"

for pet in [Dog("Max", "Lab"), Cat("Tom")]:
    print(pet.describe())
print(isinstance(Dog("a", "b"), Animal), issubclass(Cat, Animal))
```

`describe` lives only in `Animal`, but it calls the subclass's `speak`. That is the power of overriding.

## Multiple inheritance and the MRO

A class can have several parents. Python searches them in the **method resolution order** (MRO), which you can print with `Class.__mro__`.

```python
class Flyer:
    def move(self):
        return "fly"

class Swimmer:
    def move(self):
        return "swim"

    def dive(self):
        return "dive"

class Duck(Flyer, Swimmer):
    pass

d = Duck()
print(d.move(), d.dive())                  # fly dive: Flyer comes first
print([c.__name__ for c in Duck.__mro__])  # ['Duck', 'Flyer', 'Swimmer', 'object']
```

Small "mixin" classes that add one ability are the safest use of multiple inheritance.

## Composition

Give an object other objects as attributes, and **delegate** work to them. Swapping a part is easy, and there is no fragile class hierarchy.

```python
class Engine:
    def __init__(self, hp):
        self.hp = hp

    def start(self):
        return f"{self.hp}hp engine started"

class Car:
    def __init__(self, model, engine):
        self.model = model
        self.engine = engine           # Car HAS AN Engine

    def start(self):
        return f"{self.model}: {self.engine.start()}"

print(Car("Swift", Engine(90)).start())
print(Car("Racer", Engine(400)).start())
```

## When to use which

- Use **inheritance** for a true "is a" relationship with shared behaviour, and keep hierarchies shallow (one or two levels).
- Use **composition** for "has a" relationships and whenever you want to swap behaviour at runtime.
- If you are only inheriting to reuse one helper method, compose instead.

## Common mistakes

- Forgetting `super().__init__(...)`, so parent attributes are missing.
- Deep hierarchies (five levels of subclasses) that nobody can follow.
- Inheriting from built-ins such as `dict` and expecting every method to call your overrides; `collections.UserDict` is designed for that.

## Practice

1. Build `Shape` with subclasses `Circle` and `Square` that override `area()`.
2. Make an `Employee` class and a `Manager` subclass that adds a list of reports.
3. Rewrite a `Logger` that inherits from `File` as a `Logger` that *has* a file.

## Interview questions

<details><summary>What is the MRO?</summary>

The method resolution order: the list of classes Python searches, in order, to find an attribute. It uses the C3 linearisation algorithm so that each class appears before its parents and the order of base classes is respected.
</details>

<details><summary>Why "prefer composition over inheritance"?</summary>

Inheritance couples a subclass tightly to its parent's internals, so changes to the parent can break subclasses. Composition connects objects through small interfaces, which keeps them independent and easy to swap or test.
</details>

```quiz-python
[
  {"q": "What does super().__init__(name) do in a subclass?", "options": ["Creates a new parent object", "Runs the parent's __init__ on this object", "Deletes the parent"], "answer": 1, "why": "It lets the parent initialise its part of the object."},
  {"q": "class Duck(Flyer, Swimmer): both parents define move(). Which runs?", "options": ["Flyer's", "Swimmer's", "An error"], "answer": 0, "why": "The MRO searches Flyer before Swimmer."},
  {"q": "Car has an Engine attribute. That is...", "options": ["Inheritance", "Composition", "Polymorphism"], "answer": 1, "why": "A has-a relationship built from parts is composition."}
]
```
:::

::: go
## No inheritance, by design

Go has no `extends` and no class hierarchies. You reuse code by **composition**: putting one struct inside another. Interfaces (next lesson) give you polymorphism.

## Embedding

Writing a type inside a struct **without a field name** embeds it. The outer struct gets the inner type's fields and methods "promoted", so you can call them directly.

```go
package main

import "fmt"

type Animal struct {
    Name string
}

func (a Animal) Describe() string { return "I am " + a.Name }

type Dog struct {
    Animal // embedded: Dog gets Name and Describe
    Breed  string
}

func (d Dog) Speak() string { return "Woof" }

func main() {
    d := Dog{Animal: Animal{Name: "Max"}, Breed: "Lab"}
    fmt.Println(d.Name, d.Describe(), d.Speak())
    fmt.Println(d.Animal.Name) // the embedded value is still there by its type name
}
```

Embedding is **not** inheritance. `Describe` still runs on the inner `Animal`, knows nothing about `Dog`, and cannot call a `Dog` method. A `Dog` is not an `Animal` either: you cannot pass a `Dog` where an `Animal` is expected.

## "Overriding" by shadowing

If the outer type defines a method with the same name, it wins for calls on the outer type. Call the inner one explicitly if you need it.

```go
package main

import "fmt"

type Logger struct{}

func (Logger) Log(msg string) { fmt.Println("LOG:", msg) }

type Service struct {
    Logger
    Name string
}

func (s Service) Log(msg string) { // shadows Logger.Log
    s.Logger.Log("[" + s.Name + "] " + msg)
}

func main() {
    s := Service{Name: "auth"}
    s.Log("started")
}
```

## Plain composition with named fields

Often a named field is clearer than embedding, because the outer type's API stays explicit:

```go
package main

import "fmt"

type Engine struct{ HP int }

func (e Engine) Start() string { return fmt.Sprintf("%dhp engine started", e.HP) }

type Car struct {
    Model  string
    engine Engine // Car HAS AN Engine; callers do not see it
}

func (c Car) Start() string { return c.Model + ": " + c.engine.Start() }

func main() {
    fmt.Println(Car{"Swift", Engine{90}}.Start())
}
```

## When to embed

- Embed to reuse a type's methods as part of your own API (for example embedding `sync.Mutex` to get `Lock`/`Unlock`, or embedding an interface to wrap it).
- Use a named field when the inner type is an implementation detail.

## Common mistakes

- Expecting embedding to behave like inheritance: promoted methods cannot see the outer type's methods.
- Embedding a pointer type that is nil, then calling its methods: a nil-pointer panic.
- Two embedded types with the same method name: calling it on the outer type is a compile error ("ambiguous selector").

## Practice

1. Embed a `Timestamps` struct (`Created`, `Updated`) in `User` and `Post`.
2. Write a `CountingWriter` that embeds `io.Writer` and counts bytes written.
3. Rebuild the Python `Animal`/`Dog`/`Cat` example with an interface and two structs.

## Interview questions

<details><summary>Does Go support inheritance?</summary>

No. It supports composition through struct embedding, which promotes the inner type's fields and methods, and polymorphism through interfaces. There is no subtype relationship between an outer and an embedded struct.
</details>

<details><summary>What is a promoted method?</summary>

A method of an embedded type that can be called directly on the outer struct, as if it were the outer type's own. The receiver is still the embedded value.
</details>

```quiz-go
[
  {"q": "How do you embed Animal in Dog?", "options": ["type Dog struct { Animal }", "type Dog extends Animal", "type Dog struct { animal: Animal }"], "answer": 0, "why": "A type name without a field name embeds it."},
  {"q": "Can you pass a Dog where a function expects an Animal struct?", "options": ["Yes, Dog embeds Animal", "No, embedding is not subtyping", "Only with a pointer"], "answer": 1, "why": "Pass d.Animal, or use an interface."},
  {"q": "Two embedded types both have Close(). What happens when you call outer.Close()?", "options": ["The first one runs", "A compile error: ambiguous selector", "Both run"], "answer": 1, "why": "Go refuses to guess."}
]
```
:::

::: compare
| | Python | Go |
| --- | --- | --- |
| Inheritance | `class Dog(Animal)` | None |
| Reuse by parts | Attributes holding objects | Named fields or embedding |
| Call the parent | `super().method()` | `d.Animal.Method()` |
| Polymorphism | Overriding, duck typing | Interfaces |
:::
